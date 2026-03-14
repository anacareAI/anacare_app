"""
scripts/batch_demo.py

Runs compare_providers() across multiple surgical episodes and
prints a full report. This is what you show a payer.

Usage:
  python -m scripts.batch_demo                  # mock data
  python -m scripts.batch_demo --live           # real S3 data
  python -m scripts.batch_demo --episode knee   # single episode
"""

import argparse
from core.comparator import compare_providers, format_comparison_report
from rules.schema import EPISODE_DEFINITIONS, get_episode_cpt_codes

DEDUCTIBLE   = 500.00
COINSURANCE  = 0.20
PAYER_PREFIX = "demo"


def run_episode(episode_key: str, use_live: bool) -> list:
    cpt_codes = get_episode_cpt_codes(episode_key)

    if use_live:
        from ingestion.s3_loader import load_all_hospital_rates_from_s3
        hospital_rates = load_all_hospital_rates_from_s3(cpt_codes, payer_prefix=PAYER_PREFIX)
    else:
        from tests.mock_data import build_mock_hospital_rates
        hospital_rates = build_mock_hospital_rates(cpt_codes)

    return compare_providers(
        cpt_codes=cpt_codes,
        hospital_rates=hospital_rates,
        deductible_remaining=DEDUCTIBLE,
        coinsurance_rate=COINSURANCE,
    )


def print_summary_table(all_results: dict):
    """
    Prints a cross-episode summary showing max savings per episode.
    This is the executive summary a payer sees first.
    """
    print("\n" + "="*70)
    print("  AnaCare — Episode Savings Summary")
    print(f"  Deductible: ${DEDUCTIBLE:,.0f} remaining  |  Coinsurance: {COINSURANCE*100:.0f}%")
    print("="*70)
    print(f"  {'Episode':<30} {'Recommended Provider':<25} {'Max Savings':>12}")
    print(f"  {'-'*68}")

    total_savings = 0
    for episode_key, results in all_results.items():
        rec          = results[0]
        episode_desc = EPISODE_DEFINITIONS[episode_key]["description"]
        savings      = rec["savings_vs_highest"]
        total_savings += savings
        print(f"  {episode_desc:<30} {rec['hospital_name']:<25} ${savings:>10,.2f}")

    print(f"  {'-'*68}")
    print(f"  {'Total potential savings across all episodes':<56} ${total_savings:>10,.2f}")
    print("="*70 + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run AnaCare batch episode cost analysis")
    parser.add_argument("--live",    action="store_true", help="Load from real S3 (default: mock data)")
    parser.add_argument("--episode", help="Run single episode by key e.g. 'total_knee_replacement'")
    parser.add_argument("--detail",  action="store_true", help="Print full line-item breakdown per episode")
    args = parser.parse_args()

    mode = "S3" if args.live else "mock data"

    # Determine which episodes to run
    if args.episode:
        if args.episode not in EPISODE_DEFINITIONS:
            print(f"Unknown episode '{args.episode}'. Valid options:")
            for k in EPISODE_DEFINITIONS:
                print(f"  {k}")
            exit(1)
        episodes_to_run = {args.episode: EPISODE_DEFINITIONS[args.episode]}
    else:
        episodes_to_run = EPISODE_DEFINITIONS

    print(f"\nRunning {len(episodes_to_run)} episode(s) using {mode}...")

    all_results = {}
    for episode_key in episodes_to_run:
        try:
            results = run_episode(episode_key, use_live=args.live)
            all_results[episode_key] = results

            if args.detail:
                episode_desc = EPISODE_DEFINITIONS[episode_key]["description"]
                print(format_comparison_report(results, episode_name=episode_desc))

        except Exception as e:
            print(f"  ⚠ Skipped '{episode_key}': {e}")

    if all_results:
        print_summary_table(all_results)
