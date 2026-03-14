"""
core/calculator.py

AnaCare episode cost calculator.
Given a list of CPT codes and a patient's benefit state, calculates
patient vs insurer responsibility for the full episode.
"""

from decimal import Decimal, ROUND_HALF_UP


def _to_decimal(value: float) -> Decimal:
    return Decimal(str(value))


def _round_cents(value: Decimal) -> float:
    return float(value.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def calculate_episode_out_of_pocket(
    cpt_codes: list,
    cpt_rates: dict,
    deductible_remaining: float,
    coinsurance_rate: float,
    episode_copay: float = 0.0,
    out_of_pocket_max: float = 0.0,
    network_tier: str = "in_network",
) -> dict:
    """
    Calculates patient vs insurer responsibility for a surgical episode
    composed of one or more CPT codes.

    Adjudication order per CPT code:
      1. Deductible   — patient pays 100% until annual deductible is exhausted
      2. Coinsurance  — patient pays coinsurance_rate % of post-deductible balance
      3. Episode copay — flat fee added once at the episode level
      4. OOP max cap  — total patient cost capped at out_of_pocket_max (if > 0)
    """
    if not cpt_codes:
        raise ValueError("cpt_codes list cannot be empty")
    if not 0 <= coinsurance_rate <= 1:
        raise ValueError(f"coinsurance_rate must be between 0 and 1, got {coinsurance_rate}")
    if deductible_remaining < 0:
        raise ValueError(f"deductible_remaining cannot be negative, got {deductible_remaining}")
    if episode_copay < 0:
        raise ValueError(f"episode_copay cannot be negative, got {episode_copay}")

    line_items = []
    remaining_deductible = _to_decimal(deductible_remaining)
    codes_with_data = 0

    for code in cpt_codes:
        if code not in cpt_rates:
            raise ValueError(f"CPT code '{code}' not found in rate data")

        rate = cpt_rates[code].get("negotiated_rate")
        if rate is None or rate <= 0:
            raise ValueError(f"CPT code '{code}' has invalid negotiated_rate: {rate}")

        codes_with_data += 1
        negotiated_rate     = _to_decimal(rate)
        deductible_applied  = min(remaining_deductible, negotiated_rate)
        coinsurance_owed    = (negotiated_rate - deductible_applied) * _to_decimal(coinsurance_rate)
        patient_resp        = deductible_applied + coinsurance_owed
        insurer_resp        = negotiated_rate - patient_resp

        line_items.append({
            "cpt_code":               code,
            "description":            cpt_rates[code].get("description", ""),
            "negotiated_rate":        _round_cents(negotiated_rate),
            "deductible_applied":     _round_cents(deductible_applied),
            "coinsurance_owed":       _round_cents(coinsurance_owed),
            "patient_responsibility": _round_cents(patient_resp),
            "insurer_responsibility": _round_cents(insurer_resp),
        })

        remaining_deductible = max(Decimal("0"), remaining_deductible - deductible_applied)

    total_negotiated = _round_cents(sum(_to_decimal(i["negotiated_rate"])        for i in line_items))
    total_patient    = _round_cents(sum(_to_decimal(i["patient_responsibility"])  for i in line_items) + _to_decimal(episode_copay))
    total_insurer    = _round_cents(_to_decimal(total_negotiated) - _to_decimal(total_patient))

    oop_max_applied = False
    if out_of_pocket_max > 0 and total_patient > out_of_pocket_max:
        overflow = _round_cents(_to_decimal(total_patient) - _to_decimal(out_of_pocket_max))
        total_patient = out_of_pocket_max
        total_insurer = _round_cents(_to_decimal(total_insurer) + _to_decimal(overflow))
        oop_max_applied = True

    completeness = codes_with_data / len(cpt_codes) if cpt_codes else 0
    if completeness >= 0.9:
        cost_confidence = "high"
    elif completeness >= 0.6:
        cost_confidence = "medium"
    else:
        cost_confidence = "low"

    return {
        "line_items":                   line_items,
        "episode_copay":                episode_copay,
        "total_negotiated_rate":        total_negotiated,
        "total_patient_responsibility": total_patient,
        "total_insurer_responsibility": total_insurer,
        "savings_vs_highest":           0.0,
        "network_tier":                 network_tier,
        "cost_confidence":              cost_confidence,
        "oop_max_applied":              oop_max_applied,
    }
