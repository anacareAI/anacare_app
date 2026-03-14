"""
scripts/pipeline.py

Full AnaCare pipeline: S3 → validate → compare → report.

This is the single script that runs the entire system end to end.
Every step is logged so you can see exactly where data flows.

Usage:
  python -m scripts.pipeline                           # mock data, all episodes
  python -m scripts.pipeline --live                    # real S3 data
  python -m scripts.pipeline --episode total_knee_replacement
  python -m scripts.pipeline --deductible 1500 --coinsurance 0.30
  python -m scripts.pipeline --live --upload-first     # ingest + upload + run
"""

import argparse
import time
from rules.schema import EPISODE_DEFINITIONS, get_episode_cpt_codes
from core.comparator import compare_providers, format_comparison_report

BUCKET      = "anacare-payers"
PAYER       = "Cigna"
PREFIX      = "demo"


def step(label: str):
    print(f"\n{'─'*50}")
    print(f"  {label}")
    print(f"{'─'*50}")


def run_pipeline(
    episode_key: str,
    deductible: float,
    coinsurance: float,
    use_live: bool,
    verbose: bool,
):
    episode_desc = EPISODE_DEFINITIONS[episode_key]["description"]
    cpt_codes    = get_episode_cpt_codes(episode_key)

    # ── Step 1: Load rates ──────────────────────────────────────────
    step(f"Step 1 — Load rates ({episode_desc})")
    print(f"  CPT codes:  {', '.join(cpt_codes)}")
    print(f"  Source:     {'S3 s3://' + BUCKET + '/' + PREFIX if use_live else 'mock data'}")

    t0 = time.time()
    if use_live:
        from ingestion.s3_loader import load_all_hospital_rates_from_s3
        hospital_rates = load_all_hospital_rates_from_s3(cpt_codes, payer_prefix=PREFIX)
    else:
        from tests.mock_data import build_mock_hospital_rates
        hospital_rates = build_mock_hospital_rates(cpt_codes)
    load_time = round(time.time() - t0, 3)

    print(f"  Loaded {len(hospital_rates)} hospitals in {load_time}s")
    if verbose:
        for hid, rates in hospital_rates.items():
            print(f"    {hid} — {rates['hospital_name']}")
            for code in cpt_codes:
                if code in rates:
                    print(f"      CPT {code}: ${rates[code]['negotiated_rate']:,.2f}")

    # ── Step 2: Run calculator ──────────────────────────────────────
    step("Step 2 — Calculate episode costs per provider")
    print(f"  Deductible remaining: ${deductible:,.2f}")
    print(f"  Coinsurance rate:     {coinsurance*100:.0f}%")

    t0 = time.time()
    results = compare_providers(
        cpt_codes=cpt_codes,
        hospital_rates=hospital_rates,
        deductible_remaining=deductible,
        coinsurance_rate=coinsurance,
    )
    calc_time = round(time.time() - t0, 3)
    print(f"  Calculated {len(results)} providers in {calc_time}s")

    # ── Step 3: Print report ────────────────────────────────────────
    step("Step 3 — Provider comparison report")
    print(format_comparison_report(results, episode_name=episode_desc))

    # ── Step 4: Print line items for recommended provider ───────────
    if verbose:
        step("Step 4 — Line items (recommended provider)")
        rec = results[0]
        print(f"  {rec['hospital_name']}")
        print(f"  {'CPT':<8} {'Description':<30} {'Negotiated':>12} {'Deductible':>12} {'Coinsurance':>12} {'Patient':>10} {'Insurer':>10}")
        print(f"  {'-'*96}")
        for item in rec["line_items"]:
            print(
                f"  {item['cpt_code']:<8} {item['description']:<30} "
                f"${item['negotiated_rate']:>10,.2f} "
                f"${item['deductible_applied']:>10,.2f} "
                f"${item['coinsurance_owed']:>10,.2f} "
                f"${item['patient_responsibility']:>8,.2f} "
                f"${item['insurer_responsibility']:>8,.2f}"
            )
        print(f"  {'-'*96}")
        print(
            f"  {'TOTAL':<39} "
            f"${rec['total_negotiated_rate']:>10,.2f} "
            f"{'':>12} {'':>12} "
            f"${rec['total_patient_responsibility']:>8,.2f} "
            f"${rec['total_insurer_responsibility']:>8,.2f}"
        )

    return results


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run AnaCare end-to-end pipeline")
    parser.add_argument("--live",        action="store_true",  help="Load from real S3 (default: mock data)")
    parser.add_argument("--episode",     default=None,         help="Episode key e.g. total_knee_replacement")
    parser.add_argument("--deductible",  type=float, default=500.0,  help="Patient deductible remaining (default: 500)")
    parser.add_argument("--coinsurance", type=float, default=0.20,   help="Coinsurance rate decimal (default: 0.20)")
    parser.add_argument("--verbose",     action="store_true",  help="Print line items and hospital rate details")
    parser.add_argument("--all",         action="store_true",  help="Run all defined episodes")
    args = parser.parse_args()

    episodes_to_run = (
        list(EPISODE_DEFINITIONS.keys()) if args.all else
        [args.episode or "total_knee_replacement"]
    )

    print("\n" + "="*50)
    print("  AnaCare Pipeline")
    print(f"  Mode:        {'live S3' if args.live else 'mock data'}")
    print(f"  Episodes:    {len(episodes_to_run)}")
    print(f"  Deductible:  ${args.deductible:,.2f}")
    print(f"  Coinsurance: {args.coinsurance*100:.0f}%")
    print("="*50)

    for episode_key in episodes_to_run:
        if episode_key not in EPISODE_DEFINITIONS:
            print(f"Unknown episode '{episode_key}'. Valid options: {list(EPISODE_DEFINITIONS.keys())}")
            continue
        try:
            run_pipeline(
                episode_key=episode_key,
                deductible=args.deductible,
                coinsurance=args.coinsurance,
                use_live=args.live,
                verbose=args.verbose,
            )
        except Exception as e:
            print(f"\n✗ Pipeline failed for '{episode_key}': {e}")
            raise
