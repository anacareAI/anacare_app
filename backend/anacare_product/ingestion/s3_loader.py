"""
ingestion/s3_loader.py

Loads CPT rate JSON files from S3 and assembles them into the
format the calculator expects. Validates every file through the
rules layer before returning data.
"""

import json
import boto3
from botocore.exceptions import ClientError

from rules.schema import validate_cpt_file

BUCKET_NAME = "anacare-payers"
DEFAULT_PREFIX = "demo"


def load_cpt_file_from_s3(
    cpt_code: str,
    payer_prefix: str = DEFAULT_PREFIX,
    bucket: str = BUCKET_NAME,
) -> dict:
    """
    Loads and validates a single CPT rate file from S3.

    Expects file at: s3://{bucket}/{payer_prefix}/cpt_{cpt_code}.json

    Args:
        cpt_code:     CPT code string e.g. "27447"
        payer_prefix: S3 folder prefix e.g. "demo" or "cigna"
        bucket:       S3 bucket name

    Returns:
        Validated CPT rate data dict

    Raises:
        ValueError: if file not found or data fails validation
        RuntimeError: on unexpected S3 errors
    """
    s3  = boto3.client("s3")
    key = f"{payer_prefix}/cpt_{cpt_code}.json"

    try:
        response = s3.get_object(Bucket=bucket, Key=key)
        raw_data = json.loads(response["Body"].read())
        print(f"✓ Loaded s3://{bucket}/{key}")
    except ClientError as e:
        error_code = e.response["Error"]["Code"]
        if error_code == "NoSuchKey":
            raise ValueError(f"File not found: s3://{bucket}/{key}")
        raise RuntimeError(f"S3 error loading '{key}': {e}")

    # Run every record through the rules layer before returning
    validated = validate_cpt_file(raw_data)
    print(f"✓ Validated {len(validated['rates'])} rate records for CPT {cpt_code}")
    return validated


def load_episode_rates_from_s3(
    cpt_codes: list,
    payer_prefix: str = DEFAULT_PREFIX,
    hospital_id: str = None,
) -> dict:
    """
    Loads rates for multiple CPT codes and assembles them into the
    flat dict format calculate_episode_out_of_pocket expects.

    Optionally filters to a specific hospital by hospital_id.
    If no hospital_id is given, uses the first rate record in each file.

    Args:
        cpt_codes:    List of CPT code strings
        payer_prefix: S3 folder prefix e.g. "demo" or "cigna"
        hospital_id:  Optional hospital_id to filter rates by

    Returns:
        {
          "27447": {"description": "Total knee replacement", "negotiated_rate": 4200.00},
          "00400": {"description": "Anesthesia",             "negotiated_rate":  800.00},
        }
    """
    cpt_rates = {}

    for cpt_code in cpt_codes:
        data = load_cpt_file_from_s3(cpt_code, payer_prefix=payer_prefix)

        # Find the right rate record
        if hospital_id:
            matching = [r for r in data["rates"] if r["hospital_id"] == hospital_id]
            if not matching:
                raise ValueError(
                    f"No rate found for hospital '{hospital_id}' "
                    f"in CPT file '{cpt_code}'"
                )
            rate_record = matching[0]
        else:
            rate_record = data["rates"][0]

        cpt_rates[cpt_code] = {
            "description":    data["description"],
            "negotiated_rate": rate_record["negotiated_rate"],
            "hospital_id":    rate_record["hospital_id"],
            "hospital_name":  rate_record["hospital_name"],
        }

    return cpt_rates


def load_all_hospital_rates_from_s3(
    cpt_codes: list,
    payer_prefix: str = DEFAULT_PREFIX,
) -> dict:
    """
    Loads rates for multiple CPT codes across ALL hospitals in the file.
    Used by compare_providers() to get every hospital's rate in one call.

    Returns:
        {
          "NYP_001": {
            "hospital_name": "NewYork-Presbyterian",
            "27447": {"description": "...", "negotiated_rate": 4200.00},
            "00400": {"description": "...", "negotiated_rate":  800.00},
          },
          "MSHS_001": { ... }
        }
    """
    # hospital_id → { cpt_code → rate_data }
    hospitals = {}

    for cpt_code in cpt_codes:
        data = load_cpt_file_from_s3(cpt_code, payer_prefix=payer_prefix)

        for record in data["rates"]:
            hid = record["hospital_id"]

            if hid not in hospitals:
                hospitals[hid] = {"hospital_name": record["hospital_name"]}

            hospitals[hid][cpt_code] = {
                "description":     data["description"],
                "negotiated_rate": record["negotiated_rate"],
            }

    return hospitals
