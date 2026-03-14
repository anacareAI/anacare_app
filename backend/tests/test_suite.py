"""
tests/test_suite.py

AnaCare full test suite.
Covers: calculator, schema validation, provider comparison.
Runs entirely on mock data — no AWS credentials required.

Run with: python -m tests.test_suite
"""

import sys
import traceback
from decimal import Decimal

from core.calculator import calculate_episode_out_of_pocket
from core.comparator import compare_providers, format_comparison_report
from rules.schema import validate_cpt_file, validate_cpt_code, get_episode_cpt_codes
from tests.mock_data import build_mock_hospital_rates, MOCK_CPT_FILES

PASS = "✓ PASS"
FAIL = "✗ FAIL"

results = []


def run_test(name: str, fn):
    try:
        fn()
        print(f"  {PASS}  {name}")
        results.append((name, True))
    except Exception as e:
        print(f"  {FAIL}  {name}")
        print(f"         {e}")
        results.append((name, False))


# =============================================================================
# Calculator tests
# =============================================================================

def test_single_cpt_basic():
    rates = {"27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00}}
    result = calculate_episode_out_of_pocket(
        cpt_codes=["27447"], cpt_rates=rates,
        deductible_remaining=500, coinsurance_rate=0.20,
    )
    assert result["total_negotiated_rate"] == 4200.00
    assert result["line_items"][0]["deductible_applied"] == 500.00
    assert result["line_items"][0]["coinsurance_owed"] == 740.00    # (4200-500)*0.20
    assert result["total_patient_responsibility"] == 1240.00
    assert result["total_insurer_responsibility"] == 2960.00


def test_deductible_carry_forward():
    """Deductible consumed by first CPT code — subsequent codes go straight to coinsurance."""
    rates = {
        "27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00},
        "00400": {"description": "Anesthesia",             "negotiated_rate":  800.00},
        "99232": {"description": "Post-op visit",          "negotiated_rate":  180.00},
    }
    result = calculate_episode_out_of_pocket(
        cpt_codes=["27447", "00400", "99232"], cpt_rates=rates,
        deductible_remaining=500, coinsurance_rate=0.20,
    )
    items = result["line_items"]
    assert items[0]["deductible_applied"] == 500.00   # 27447 consumes full deductible
    assert items[1]["deductible_applied"] == 0.00     # 00400 — deductible gone
    assert items[2]["deductible_applied"] == 0.00     # 99232 — deductible gone
    assert items[1]["coinsurance_owed"] == 160.00     # 800 * 0.20
    assert items[2]["coinsurance_owed"] == 36.00      # 180 * 0.20
    assert result["total_patient_responsibility"] == 1436.00
    assert result["total_insurer_responsibility"] == 3744.00


def test_deductible_already_met():
    """Deductible is 0 — everything goes straight to coinsurance."""
    rates = {"27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00}}
    result = calculate_episode_out_of_pocket(
        cpt_codes=["27447"], cpt_rates=rates,
        deductible_remaining=0, coinsurance_rate=0.20,
    )
    assert result["line_items"][0]["deductible_applied"] == 0.00
    assert result["line_items"][0]["coinsurance_owed"] == 840.00    # 4200 * 0.20
    assert result["total_patient_responsibility"] == 840.00
    assert result["total_insurer_responsibility"] == 3360.00


def test_deductible_exceeds_rate():
    """Deductible larger than the negotiated rate — patient pays 100% of the bill."""
    rates = {"99232": {"description": "Post-op visit", "negotiated_rate": 180.00}}
    result = calculate_episode_out_of_pocket(
        cpt_codes=["99232"], cpt_rates=rates,
        deductible_remaining=3000, coinsurance_rate=0.20,
    )
    assert result["line_items"][0]["deductible_applied"] == 180.00
    assert result["line_items"][0]["coinsurance_owed"] == 0.00
    assert result["total_patient_responsibility"] == 180.00
    assert result["total_insurer_responsibility"] == 0.00


def test_zero_coinsurance():
    """100% covered after deductible — insurer pays everything post-deductible."""
    rates = {"27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00}}
    result = calculate_episode_out_of_pocket(
        cpt_codes=["27447"], cpt_rates=rates,
        deductible_remaining=0, coinsurance_rate=0.0,
    )
    assert result["total_patient_responsibility"] == 0.00
    assert result["total_insurer_responsibility"] == 4200.00


def test_episode_copay():
    """Copay added once at episode level, not per CPT code."""
    rates = {
        "27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00},
        "00400": {"description": "Anesthesia",             "negotiated_rate":  800.00},
    }
    result = calculate_episode_out_of_pocket(
        cpt_codes=["27447", "00400"], cpt_rates=rates,
        deductible_remaining=0, coinsurance_rate=0.20,
        episode_copay=100.00,
    )
    # Patient: (4200 * 0.20) + (800 * 0.20) + 100 copay = 840 + 160 + 100 = 1100
    assert result["total_patient_responsibility"] == 1100.00
    assert result["episode_copay"] == 100.00


def test_patient_plus_insurer_equals_negotiated():
    """Patient responsibility + insurer responsibility must always equal negotiated rate."""
    rates = {
        "27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00},
        "00400": {"description": "Anesthesia",             "negotiated_rate":  800.00},
    }
    result = calculate_episode_out_of_pocket(
        cpt_codes=["27447", "00400"], cpt_rates=rates,
        deductible_remaining=500, coinsurance_rate=0.20,
    )
    total = round(result["total_patient_responsibility"] + result["total_insurer_responsibility"], 2)
    assert total == result["total_negotiated_rate"]


# =============================================================================
# Input validation tests
# =============================================================================

def test_invalid_coinsurance_rate():
    rates = {"27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00}}
    try:
        calculate_episode_out_of_pocket(
            cpt_codes=["27447"], cpt_rates=rates,
            deductible_remaining=500, coinsurance_rate=20,  # should be 0.20
        )
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


def test_missing_cpt_code():
    rates = {"27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00}}
    try:
        calculate_episode_out_of_pocket(
            cpt_codes=["27447", "99999"], cpt_rates=rates,
            deductible_remaining=500, coinsurance_rate=0.20,
        )
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


def test_empty_cpt_codes():
    rates = {"27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00}}
    try:
        calculate_episode_out_of_pocket(
            cpt_codes=[], cpt_rates=rates,
            deductible_remaining=500, coinsurance_rate=0.20,
        )
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


def test_negative_deductible():
    rates = {"27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00}}
    try:
        calculate_episode_out_of_pocket(
            cpt_codes=["27447"], cpt_rates=rates,
            deductible_remaining=-100, coinsurance_rate=0.20,
        )
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


# =============================================================================
# Schema validation tests
# =============================================================================

def test_valid_cpt_file():
    validated = validate_cpt_file(MOCK_CPT_FILES["27447"])
    assert validated["cpt_code"] == "27447"
    assert len(validated["rates"]) == 3


def test_invalid_cpt_code():
    try:
        validate_cpt_code("99999")
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


def test_cpt_code_normalization():
    """Leading zeros and whitespace should be stripped."""
    assert validate_cpt_code(" 27447 ") == "27447"


def test_missing_rate_field():
    bad_file = {
        "cpt_code": "27447",
        "payer": "Cigna",
        "description": "Total knee replacement",
        "rates": [{"hospital_id": "NYP_001", "negotiated_rate": 4200.00}],  # missing npi, state, hospital_name
    }
    try:
        validate_cpt_file(bad_file)
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


def test_zero_negotiated_rate():
    bad_file = {
        "cpt_code": "27447",
        "payer": "Cigna",
        "description": "Total knee replacement",
        "rates": [{
            "hospital_id": "NYP_001", "hospital_name": "NYP",
            "npi": "1234567890", "state": "NY",
            "negotiated_rate": 0.0,   # invalid
        }],
    }
    try:
        validate_cpt_file(bad_file)
        assert False, "Should have raised ValueError"
    except ValueError:
        pass


def test_episode_definition_lookup():
    codes = get_episode_cpt_codes("total_knee_replacement")
    assert "27447" in codes
    assert "00400" in codes


def test_episode_payer_override():
    override = {"cpt_codes": ["27447", "00400", "99232", "97110"]}
    codes = get_episode_cpt_codes("total_knee_replacement", payer_override=override)
    assert "97110" in codes


# =============================================================================
# Provider comparison tests
# =============================================================================

def test_compare_providers_ranking():
    """Cheapest insurer cost should be first."""
    hospital_rates = build_mock_hospital_rates(["27447", "00400", "99232"])
    results = compare_providers(
        cpt_codes=["27447", "00400", "99232"],
        hospital_rates=hospital_rates,
        deductible_remaining=500,
        coinsurance_rate=0.20,
    )
    # Results should be sorted ascending by insurer cost
    insurer_costs = [r["total_insurer_responsibility"] for r in results]
    assert insurer_costs == sorted(insurer_costs)


def test_compare_providers_savings():
    """savings_vs_highest for the most expensive provider should be 0."""
    hospital_rates = build_mock_hospital_rates(["27447", "00400", "99232"])
    results = compare_providers(
        cpt_codes=["27447", "00400", "99232"],
        hospital_rates=hospital_rates,
        deductible_remaining=500,
        coinsurance_rate=0.20,
    )
    assert results[-1]["savings_vs_highest"] == 0.0
    assert results[0]["savings_vs_highest"] > 0.0


def test_compare_providers_recommended_is_cheapest():
    """First result should always be the recommended (cheapest) provider."""
    hospital_rates = build_mock_hospital_rates(["27447", "00400", "99232"])
    results = compare_providers(
        cpt_codes=["27447", "00400", "99232"],
        hospital_rates=hospital_rates,
        deductible_remaining=0,
        coinsurance_rate=0.20,
    )
    # Mount Sinai has the lowest rates across all three CPT codes
    assert results[0]["hospital_id"] == "MSHS_001"


# =============================================================================
# Demo script — the full end-to-end story
# =============================================================================

def run_demo():
    print("\n" + "="*60)
    print("  AnaCare — End-to-End Demo")
    print("  Total Knee Replacement Episode | Cigna | 3 Providers")
    print("="*60)

    hospital_rates = build_mock_hospital_rates(["27447", "00400", "99232"])

    results = compare_providers(
        cpt_codes=["27447", "00400", "99232"],
        hospital_rates=hospital_rates,
        deductible_remaining=500,
        coinsurance_rate=0.20,
    )

    print(format_comparison_report(results, episode_name="Total Knee Replacement"))

    recommended = results[0]
    print(f"  Recommended provider: {recommended['hospital_name']}")
    print(f"  Insurer saves:        ${recommended['savings_vs_highest']:,.2f} vs most expensive")
    print(f"  Patient owes:         ${recommended['total_patient_responsibility']:,.2f}\n")


# =============================================================================
# Runner
# =============================================================================

if __name__ == "__main__":
    print("\n=== AnaCare Test Suite ===\n")

    print("── Calculator ──────────────────────────────")
    run_test("Single CPT basic math",               test_single_cpt_basic)
    run_test("Deductible carry-forward",            test_deductible_carry_forward)
    run_test("Deductible already met",              test_deductible_already_met)
    run_test("Deductible exceeds rate",             test_deductible_exceeds_rate)
    run_test("Zero coinsurance",                    test_zero_coinsurance)
    run_test("Episode copay added once",            test_episode_copay)
    run_test("Patient + insurer = negotiated rate", test_patient_plus_insurer_equals_negotiated)

    print("\n── Input Validation ────────────────────────")
    run_test("Invalid coinsurance rate (20 not 0.20)", test_invalid_coinsurance_rate)
    run_test("Missing CPT code",                       test_missing_cpt_code)
    run_test("Empty CPT codes list",                   test_empty_cpt_codes)
    run_test("Negative deductible",                    test_negative_deductible)

    print("\n── Schema Validation ───────────────────────")
    run_test("Valid CPT file passes",           test_valid_cpt_file)
    run_test("Invalid CPT code rejected",       test_invalid_cpt_code)
    run_test("CPT code normalization",          test_cpt_code_normalization)
    run_test("Missing rate field rejected",     test_missing_rate_field)
    run_test("Zero negotiated rate rejected",   test_zero_negotiated_rate)
    run_test("Episode definition lookup",       test_episode_definition_lookup)
    run_test("Episode payer override",          test_episode_payer_override)

    print("\n── Provider Comparison ─────────────────────")
    run_test("Ranking by insurer cost",          test_compare_providers_ranking)
    run_test("Savings calculation",              test_compare_providers_savings)
    run_test("Recommended is cheapest",          test_compare_providers_recommended_is_cheapest)

    passed = sum(1 for _, ok in results if ok)
    total  = len(results)
    print(f"\n{'='*44}")
    print(f"  {passed}/{total} tests passed")
    print(f"{'='*44}\n")

    if passed < total:
        sys.exit(1)

    run_demo()
