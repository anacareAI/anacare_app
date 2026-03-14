"""
demo.py

AnaCare end-to-end pipeline demo.
Loads rates from S3, compares providers, surfaces savings.

Usage:
  python demo.py                     # uses mock data (no AWS needed)
  python demo.py --live              # loads from real S3 bucket
"""

import sys
from core.comparator import compare_providers, format_comparison_report
from rules.schema import get_episode_cpt_codes

EPISODE        = "total_knee_replacement"
PAYER_PREFIX   = "demo"
DEDUCTIBLE     = 500.00
COINSURANCE    = 0.20

def run_mock():
    from tests.mock_data import build_mock_hospital_rates
    cpt_codes      = get_episode_cpt_codes(EPISODE)
    hospital_rates = build_mock_hospital_rates(cpt_codes)
    return cpt_codes, hospital_rates

def run_live():
    from ingestion.s3_loader import load_all_hospital_rates_from_s3
    cpt_codes      = get_episode_cpt_codes(EPISODE)
    hospital_rates = load_all_hospital_rates_from_s3(cpt_codes, payer_prefix=PAYER_PREFIX)
    return cpt_codes, hospital_rates

if __name__ == "__main__":
    live = "--live" in sys.argv
    mode = "S3" if live else "mock data"
    print(f"\nLoading rates from {mode}...")

    cpt_codes, hospital_rates = run_live() if live else run_mock()

    results = compare_providers(
        cpt_codes=cpt_codes,
        hospital_rates=hospital_rates,
        deductible_remaining=DEDUCTIBLE,
        coinsurance_rate=COINSURANCE,
    )

    print(format_comparison_report(results, episode_name="Total Knee Replacement"))
