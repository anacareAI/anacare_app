"""
ingestion/cms_ingestor.py

Parses real CMS hospital price transparency JSON files into AnaCare's
S3 rate format.

CMS mandates all hospitals publish machine-readable files. These files
are massive (often GBs) and inconsistently formatted. This script:
  1. Fetches or reads a hospital's CMS transparency file
  2. Filters to only CPT codes AnaCare supports
  3. Normalizes the rate records into AnaCare's schema
  4. Writes one output JSON file per CPT code

CMS file format reference:
  https://www.cms.gov/healthplan-price-transparency/resources/reference-guide

Usage:
  python -m ingestion.cms_ingestor --file ./data/hospital_rates.json --payer cigna
  python -m ingestion.cms_ingestor --url https://hospital.com/rates.json --payer cigna
"""

import json
import argparse
import os
from pathlib import Path
from rules.schema import VALID_CPT_CODES, validate_rate_record

OUTPUT_DIR = Path("./data/processed")


def parse_cms_file(raw: dict, payer_filter: str, hospital_meta: dict) -> dict:
    """
    Parses a CMS price transparency file and extracts negotiated rates
    for supported CPT codes under the specified payer.

    CMS files vary in structure across hospitals. This handles the two
    most common formats:
      - Standard format: top-level "standard_charge_information" array
      - Flat format: top-level array of charge objects

    Args:
        raw:           Parsed JSON content of the CMS file
        payer_filter:  Payer name to filter by e.g. "Cigna" (case-insensitive)
        hospital_meta: Dict with hospital_id, hospital_name, npi, state

    Returns:
        Dict keyed by CPT code, each value a list of rate records
        ready for AnaCare's schema
    """
    extracted = {}

    # Determine which array contains the charge data
    charges = (
        raw.get("standard_charge_information") or
        raw.get("standard_charges") or
        raw if isinstance(raw, list) else
        []
    )

    if not charges:
        print(f"  ⚠ No charge data found in file")
        return extracted

    print(f"  Found {len(charges):,} charge records — filtering...")

    skipped_payer   = 0
    skipped_cpt     = 0
    skipped_invalid = 0
    accepted        = 0

    for charge in charges:
        # Extract billing code
        code = (
            str(charge.get("code") or
                charge.get("billing_code") or
                charge.get("cpt_code") or "")
            .strip()
            .lstrip("0")
            .zfill(5)
        )

        # Only process codes AnaCare supports
        if code not in VALID_CPT_CODES:
            skipped_cpt += 1
            continue

        # Extract payer-specific rates
        payer_rates = (
            charge.get("payer_specific_negotiated_rates") or
            charge.get("negotiated_rates") or
            []
        )

        for payer_rate in payer_rates:
            payer_name = (
                payer_rate.get("payer_name") or
                payer_rate.get("payer") or ""
            )

            # Filter to specified payer (case-insensitive partial match)
            if payer_filter.lower() not in payer_name.lower():
                skipped_payer += 1
                continue

            # Extract the rate value
            rate_value = (
                payer_rate.get("negotiated_rate") or
                payer_rate.get("negotiated_price") or
                payer_rate.get("rate") or
                0
            )

            try:
                rate_float = float(rate_value)
                if rate_float <= 0:
                    skipped_invalid += 1
                    continue
            except (TypeError, ValueError):
                skipped_invalid += 1
                continue

            record = {
                "hospital_id":     hospital_meta["hospital_id"],
                "hospital_name":   hospital_meta["hospital_name"],
                "npi":             hospital_meta["npi"],
                "state":           hospital_meta["state"],
                "negotiated_rate": round(rate_float, 2),
            }

            try:
                validated = validate_rate_record(record)
            except ValueError as e:
                skipped_invalid += 1
                continue

            if code not in extracted:
                extracted[code] = []
            extracted[code].append(validated)
            accepted += 1

    print(f"  Accepted: {accepted} | Skipped (CPT): {skipped_cpt:,} | Skipped (payer): {skipped_payer:,} | Skipped (invalid): {skipped_invalid}")
    return extracted


def write_cpt_files(extracted_rates: dict, payer: str, hospital_meta: dict) -> list:
    """
    Writes one output JSON file per CPT code in AnaCare's S3 schema.

    Args:
        extracted_rates: Output of parse_cms_file()
        payer:           Payer name string e.g. "Cigna"
        hospital_meta:   Hospital metadata dict

    Returns:
        List of output file paths written
    """
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    written = []

    for cpt_code, rate_records in extracted_rates.items():
        output = {
            "cpt_code":    cpt_code,
            "payer":       payer,
            "description": VALID_CPT_CODES[cpt_code],
            "rates":       rate_records,
        }

        filename = OUTPUT_DIR / f"cpt_{cpt_code}.json"

        # If file exists, merge hospital's rates in rather than overwriting
        if filename.exists():
            with open(filename, "r") as f:
                existing = json.load(f)
            existing_npis = {r["npi"] for r in existing.get("rates", [])}
            new_records   = [r for r in rate_records if r["npi"] not in existing_npis]
            existing["rates"].extend(new_records)
            output = existing
            print(f"  Merged {len(new_records)} new records into {filename.name}")
        else:
            print(f"  Created {filename.name} with {len(rate_records)} records")

        with open(filename, "w") as f:
            json.dump(output, f, indent=2)

        written.append(str(filename))

    return written


def ingest_from_file(filepath: str, payer: str, hospital_meta: dict):
    print(f"\n── Ingesting from file: {filepath}")
    with open(filepath, "r") as f:
        raw = json.load(f)
    extracted = parse_cms_file(raw, payer, hospital_meta)
    return write_cpt_files(extracted, payer, hospital_meta)


def ingest_from_url(url: str, payer: str, hospital_meta: dict):
    """
    Downloads and ingests a CMS file directly from a URL.
    CMS files can be very large — this streams in chunks.
    """
    import urllib.request
    import tempfile

    print(f"\n── Downloading CMS file from: {url}")
    with tempfile.NamedTemporaryFile(suffix=".json", delete=False) as tmp:
        urllib.request.urlretrieve(url, tmp.name)
        print(f"  Downloaded to {tmp.name}")
        return ingest_from_file(tmp.name, payer, hospital_meta)


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Ingest CMS price transparency file into AnaCare format")
    parser.add_argument("--file",         help="Path to local CMS JSON file")
    parser.add_argument("--url",          help="URL of CMS JSON file")
    parser.add_argument("--payer",        required=True, help="Payer name to filter e.g. 'Cigna'")
    parser.add_argument("--hospital-id",  required=True, help="Internal hospital ID e.g. 'NYP_001'")
    parser.add_argument("--hospital-name",required=True, help="Hospital display name")
    parser.add_argument("--npi",          required=True, help="Hospital NPI (10 digits)")
    parser.add_argument("--state",        required=True, help="2-character state code")
    args = parser.parse_args()

    hospital_meta = {
        "hospital_id":   args.hospital_id,
        "hospital_name": args.hospital_name,
        "npi":           args.npi,
        "state":         args.state,
    }

    if args.file:
        written = ingest_from_file(args.file, args.payer, hospital_meta)
    elif args.url:
        written = ingest_from_url(args.url, args.payer, hospital_meta)
    else:
        print("Error: provide --file or --url")
        exit(1)

    print(f"\n✓ Done. {len(written)} CPT files written to {OUTPUT_DIR}/")
    for f in written:
        print(f"  {f}")
