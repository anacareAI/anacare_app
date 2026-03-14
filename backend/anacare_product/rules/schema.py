"""
rules/schema.py

AnaCare CPT rate validation rules.

Every rate record that enters the system must pass these rules before
touching the calculator. Bad data in = wrong answers out.

This is the contract between your ingestion layer and your calculator.
"""

# ---------------------------------------------------------------------------
# Episode definitions
# Which CPT codes constitute each standard surgical episode.
# These are the default definitions — can be overridden per payer client.
# ---------------------------------------------------------------------------

EPISODE_DEFINITIONS = {
    "total_knee_replacement": {
        "description": "Total knee arthroplasty",
        "primary_cpt": "27447",
        "cpt_codes": ["27447", "00400", "99232"],
    },
    "knee_arthroscopy": {
        "description": "Knee arthroscopy with meniscus repair",
        "primary_cpt": "29881",
        "cpt_codes": ["29881", "00400", "99213"],
    },
    "hip_replacement": {
        "description": "Total hip arthroplasty",
        "primary_cpt": "27130",
        "cpt_codes": ["27130", "00400", "99232"],
    },
    "spinal_fusion": {
        "description": "Lumbar spinal fusion",
        "primary_cpt": "22612",
        "cpt_codes": ["22612", "00400", "99232"],
    },
    "rotator_cuff_repair": {
        "description": "Rotator cuff repair",
        "primary_cpt": "29827",
        "cpt_codes": ["29827", "00400", "99213"],
    },
}

# ---------------------------------------------------------------------------
# CPT code master reference
# Every CPT code AnaCare currently supports with its description.
# A rate is only valid if its CPT code exists in this dict.
# ---------------------------------------------------------------------------

VALID_CPT_CODES = {
    # Orthopedic procedures
    "27447": "Total knee arthroplasty",
    "27130": "Total hip arthroplasty",
    "29881": "Knee arthroscopy with meniscus repair",
    "29827": "Rotator cuff repair",
    "22612": "Lumbar spinal fusion",
    # Anesthesia
    "00400": "Anesthesia for procedures on integumentary system",
    "00630": "Anesthesia for lumbar spine procedures",
    # Post-op and office visits
    "99232": "Subsequent hospital care, moderate complexity",
    "99213": "Office visit, established patient, low-moderate complexity",
    # Imaging
    "73721": "MRI knee without contrast",
    "73222": "MRI shoulder without contrast",
}

# ---------------------------------------------------------------------------
# Required fields for every rate record
# ---------------------------------------------------------------------------

REQUIRED_RATE_FIELDS = [
    "hospital_id",
    "hospital_name",
    "npi",
    "state",
    "negotiated_rate",
]

# ---------------------------------------------------------------------------
# Validation functions
# ---------------------------------------------------------------------------

def validate_cpt_code(cpt_code: str) -> str:
    """
    Normalizes and validates a CPT code string.
    Strips whitespace and leading zeros, uppercases.
    Raises ValueError if not in VALID_CPT_CODES.
    """
    cleaned = cpt_code.strip().lstrip("0").upper()

    # CPT codes are always 5 characters — re-pad if stripping zeros went too far
    if len(cleaned) < 5:
        cleaned = cleaned.zfill(5)

    if cleaned not in VALID_CPT_CODES:
        raise ValueError(f"CPT code '{cpt_code}' (normalized: '{cleaned}') is not in the supported CPT list")

    return cleaned


def validate_rate_record(record: dict) -> dict:
    """
    Validates a single rate record from a JSON file.
    Returns the cleaned record or raises ValueError with a clear message.

    A valid record must have:
      - All required fields present
      - negotiated_rate > 0
      - npi is exactly 10 digits
      - state is exactly 2 characters
    """
    # Check required fields
    for field in REQUIRED_RATE_FIELDS:
        if field not in record or record[field] is None:
            raise ValueError(f"Rate record missing required field: '{field}' — record: {record}")

    # Validate negotiated_rate
    rate = record["negotiated_rate"]
    if not isinstance(rate, (int, float)) or rate <= 0:
        raise ValueError(f"negotiated_rate must be a positive number, got: {rate}")

    # Validate NPI — must be exactly 10 digits
    npi = str(record["npi"]).strip()
    if not npi.isdigit() or len(npi) != 10:
        raise ValueError(f"NPI must be exactly 10 digits, got: '{npi}'")

    # Validate state code
    state = str(record["state"]).strip().upper()
    if len(state) != 2:
        raise ValueError(f"State must be a 2-character code, got: '{state}'")

    return {
        **record,
        "npi":   npi,
        "state": state,
        "negotiated_rate": float(rate),
    }


def validate_cpt_file(data: dict) -> dict:
    """
    Validates the full contents of a CPT rate JSON file loaded from S3.

    Expected structure:
    {
      "cpt_code":    "27447",
      "payer":       "Cigna",
      "description": "Total knee replacement",
      "rates": [ { hospital records... } ]
    }

    Returns the validated and cleaned data dict.
    Raises ValueError on any structural or data issue.
    """
    # Required top-level fields
    for field in ["cpt_code", "payer", "description", "rates"]:
        if field not in data:
            raise ValueError(f"CPT file missing required top-level field: '{field}'")

    if not isinstance(data["rates"], list) or len(data["rates"]) == 0:
        raise ValueError(f"CPT file for '{data.get('cpt_code')}' has no rate records")

    # Validate the CPT code itself
    validated_cpt = validate_cpt_code(data["cpt_code"])

    # Validate every rate record
    validated_rates = []
    for i, record in enumerate(data["rates"]):
        try:
            validated_rates.append(validate_rate_record(record))
        except ValueError as e:
            raise ValueError(f"Invalid rate record at index {i} in CPT file '{data['cpt_code']}': {e}")

    return {
        **data,
        "cpt_code": validated_cpt,
        "rates":    validated_rates,
    }


def get_episode_cpt_codes(episode_name: str, payer_override: dict = None) -> list:
    """
    Returns the CPT codes for a named episode.
    Applies payer-specific overrides if provided.

    Args:
        episode_name:    Key from EPISODE_DEFINITIONS e.g. "total_knee_replacement"
        payer_override:  Optional dict with "cpt_codes" list to override defaults

    Returns:
        List of CPT code strings
    """
    if episode_name not in EPISODE_DEFINITIONS:
        raise ValueError(
            f"Unknown episode '{episode_name}'. "
            f"Valid episodes: {list(EPISODE_DEFINITIONS.keys())}"
        )

    if payer_override and "cpt_codes" in payer_override:
        return payer_override["cpt_codes"]

    return EPISODE_DEFINITIONS[episode_name]["cpt_codes"]
