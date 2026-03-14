"""
core/comparator.py

AnaCare's core value proposition in one function:
given an episode and a set of providers, rank them by insurer cost
and surface the savings opportunity.

This is what goes in front of Cigna.
"""

from core.calculator import calculate_episode_out_of_pocket


def compare_providers(
    cpt_codes: list,
    hospital_rates: dict,
    deductible_remaining: float,
    coinsurance_rate: float,
    episode_copay: float = 0.0,
) -> list:
    """
    Runs calculate_episode_out_of_pocket for the same episode across
    multiple providers and returns them ranked by insurer responsibility
    ascending (cheapest to most expensive for the insurer).

    Also calculates savings_vs_highest — the dollar amount the insurer
    saves by choosing this provider over the most expensive option.
    This is AnaCare's primary output metric.

    Args:
        cpt_codes:          CPT codes in the episode
        hospital_rates:     Output of load_all_hospital_rates_from_s3()
                            { hospital_id: { hospital_name, cpt_code: rate_data } }
        deductible_remaining: Patient's remaining deductible
        coinsurance_rate:   Patient's coinsurance rate
        episode_copay:      Flat episode copay (default $0)

    Returns:
        List of episode results sorted by total_insurer_responsibility ascending.
        Each result includes hospital metadata and savings_vs_highest.
    """
    results = []

    for hospital_id, rates in hospital_rates.items():
        hospital_name = rates.get("hospital_name", hospital_id)

        # Build the cpt_rates dict the calculator expects
        cpt_rates = {
            code: data
            for code, data in rates.items()
            if code != "hospital_name"
        }

        # Skip hospitals that don't have all required CPT codes
        missing = [code for code in cpt_codes if code not in cpt_rates]
        if missing:
            print(f"⚠ Skipping {hospital_name} — missing CPT codes: {missing}")
            continue

        episode = calculate_episode_out_of_pocket(
            cpt_codes=cpt_codes,
            cpt_rates=cpt_rates,
            deductible_remaining=deductible_remaining,
            coinsurance_rate=coinsurance_rate,
            episode_copay=episode_copay,
        )

        results.append({
            "hospital_id":                  hospital_id,
            "hospital_name":                hospital_name,
            **episode,
        })

    if not results:
        raise ValueError("No providers had complete rate data for this episode")

    # Sort by insurer responsibility ascending — cheapest first
    results.sort(key=lambda x: x["total_insurer_responsibility"])

    # Calculate savings vs the most expensive provider
    highest_insurer_cost = results[-1]["total_insurer_responsibility"]
    for result in results:
        result["savings_vs_highest"] = round(
            highest_insurer_cost - result["total_insurer_responsibility"], 2
        )

    return results


def format_comparison_report(
    results: list,
    episode_name: str = "Surgical Episode",
) -> str:
    """
    Formats compare_providers() output into a human-readable report.
    This is what a care manager sees.
    """
    lines = [
        f"\n{'='*60}",
        f"  AnaCare Provider Cost Comparison",
        f"  Episode: {episode_name}",
        f"{'='*60}",
        f"  {'Rank':<6} {'Provider':<30} {'Insurer Cost':>12} {'Patient Cost':>12} {'Savings':>10}",
        f"  {'-'*70}",
    ]

    for i, r in enumerate(results, 1):
        marker = " ← RECOMMENDED" if i == 1 else ""
        lines.append(
            f"  {i:<6} {r['hospital_name']:<30} "
            f"${r['total_insurer_responsibility']:>10,.2f} "
            f"${r['total_patient_responsibility']:>10,.2f} "
            f"${r['savings_vs_highest']:>8,.2f}"
            f"{marker}"
        )

    lines += [
        f"  {'-'*70}",
        f"  Max insurer savings by choosing recommended provider: "
        f"${results[0]['savings_vs_highest']:,.2f}",
        f"{'='*60}\n",
    ]

    return "\n".join(lines)
