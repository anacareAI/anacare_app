"""
tests/mock_data.py

Mock S3 rate data for testing without real AWS credentials.
Mirrors the exact JSON structure your S3 files use.
Two hospitals with meaningfully different rates to test comparison logic.
"""

MOCK_CPT_FILES = {
    "29881": {
        "cpt_code": "29881",
        "payer": "Cigna",
        "description": "Knee arthroscopy with meniscus repair",
        "rates": [
            {"hospital_id": "NYP_001",  "hospital_name": "NewYork-Presbyterian Hospital", "npi": "1234567890", "state": "NY", "negotiated_rate": 1800.00},
            {"hospital_id": "MSHS_001", "hospital_name": "Mount Sinai Hospital",           "npi": "0987654321", "state": "NY", "negotiated_rate": 1500.00},
            {"hospital_id": "SUTT_001", "hospital_name": "Sutter Health Sacramento",       "npi": "1122334455", "state": "CA", "negotiated_rate": 1650.00},
        ],
    },
    "27130": {
        "cpt_code": "27130",
        "payer": "Cigna",
        "description": "Total hip arthroplasty",
        "rates": [
            {"hospital_id": "NYP_001",  "hospital_name": "NewYork-Presbyterian Hospital", "npi": "1234567890", "state": "NY", "negotiated_rate": 5100.00},
            {"hospital_id": "MSHS_001", "hospital_name": "Mount Sinai Hospital",           "npi": "0987654321", "state": "NY", "negotiated_rate": 3800.00},
            {"hospital_id": "SUTT_001", "hospital_name": "Sutter Health Sacramento",       "npi": "1122334455", "state": "CA", "negotiated_rate": 4200.00},
        ],
    },
    "22612": {
        "cpt_code": "22612",
        "payer": "Cigna",
        "description": "Lumbar spinal fusion",
        "rates": [
            {"hospital_id": "NYP_001",  "hospital_name": "NewYork-Presbyterian Hospital", "npi": "1234567890", "state": "NY", "negotiated_rate": 6200.00},
            {"hospital_id": "MSHS_001", "hospital_name": "Mount Sinai Hospital",           "npi": "0987654321", "state": "NY", "negotiated_rate": 4900.00},
            {"hospital_id": "SUTT_001", "hospital_name": "Sutter Health Sacramento",       "npi": "1122334455", "state": "CA", "negotiated_rate": 5400.00},
        ],
    },
    "29827": {
        "cpt_code": "29827",
        "payer": "Cigna",
        "description": "Rotator cuff repair",
        "rates": [
            {"hospital_id": "NYP_001",  "hospital_name": "NewYork-Presbyterian Hospital", "npi": "1234567890", "state": "NY", "negotiated_rate": 3800.00},
            {"hospital_id": "MSHS_001", "hospital_name": "Mount Sinai Hospital",           "npi": "0987654321", "state": "NY", "negotiated_rate": 2900.00},
            {"hospital_id": "SUTT_001", "hospital_name": "Sutter Health Sacramento",       "npi": "1122334455", "state": "CA", "negotiated_rate": 3200.00},
        ],
    },
    "99213": {
        "cpt_code": "99213",
        "payer": "Cigna",
        "description": "Office visit, established patient",
        "rates": [
            {"hospital_id": "NYP_001",  "hospital_name": "NewYork-Presbyterian Hospital", "npi": "1234567890", "state": "NY", "negotiated_rate": 180.00},
            {"hospital_id": "MSHS_001", "hospital_name": "Mount Sinai Hospital",           "npi": "0987654321", "state": "NY", "negotiated_rate": 160.00},
            {"hospital_id": "SUTT_001", "hospital_name": "Sutter Health Sacramento",       "npi": "1122334455", "state": "CA", "negotiated_rate": 170.00},
        ],
    },
    "27447": {
        "cpt_code": "27447",
        "payer": "Cigna",
        "description": "Total knee arthroplasty",
        "rates": [
            {
                "hospital_id":    "NYP_001",
                "hospital_name":  "NewYork-Presbyterian Hospital",
                "npi":            "1234567890",
                "state":          "NY",
                "negotiated_rate": 4200.00,
            },
            {
                "hospital_id":    "MSHS_001",
                "hospital_name":  "Mount Sinai Hospital",
                "npi":            "0987654321",
                "state":          "NY",
                "negotiated_rate": 2900.00,
            },
            {
                "hospital_id":    "SUTT_001",
                "hospital_name":  "Sutter Health Sacramento",
                "npi":            "1122334455",
                "state":          "CA",
                "negotiated_rate": 3100.00,
            },
        ],
    },
    "00400": {
        "cpt_code": "00400",
        "payer": "Cigna",
        "description": "Anesthesia",
        "rates": [
            {
                "hospital_id":    "NYP_001",
                "hospital_name":  "NewYork-Presbyterian Hospital",
                "npi":            "1234567890",
                "state":          "NY",
                "negotiated_rate": 800.00,
            },
            {
                "hospital_id":    "MSHS_001",
                "hospital_name":  "Mount Sinai Hospital",
                "npi":            "0987654321",
                "state":          "NY",
                "negotiated_rate": 650.00,
            },
            {
                "hospital_id":    "SUTT_001",
                "hospital_name":  "Sutter Health Sacramento",
                "npi":            "1122334455",
                "state":          "CA",
                "negotiated_rate": 700.00,
            },
        ],
    },
    "99232": {
        "cpt_code": "99232",
        "payer": "Cigna",
        "description": "Post-op hospital visit",
        "rates": [
            {
                "hospital_id":    "NYP_001",
                "hospital_name":  "NewYork-Presbyterian Hospital",
                "npi":            "1234567890",
                "state":          "NY",
                "negotiated_rate": 180.00,
            },
            {
                "hospital_id":    "MSHS_001",
                "hospital_name":  "Mount Sinai Hospital",
                "npi":            "0987654321",
                "state":          "NY",
                "negotiated_rate": 160.00,
            },
            {
                "hospital_id":    "SUTT_001",
                "hospital_name":  "Sutter Health Sacramento",
                "npi":            "1122334455",
                "state":          "CA",
                "negotiated_rate": 170.00,
            },
        ],
    },
}


def build_mock_hospital_rates(cpt_codes: list) -> dict:
    """
    Assembles mock hospital rates in the same format
    load_all_hospital_rates_from_s3() returns.
    Allows all tests to run without AWS credentials.
    """
    hospitals = {}

    for cpt_code in cpt_codes:
        if cpt_code not in MOCK_CPT_FILES:
            raise ValueError(f"No mock data for CPT code: {cpt_code}")

        data = MOCK_CPT_FILES[cpt_code]
        for record in data["rates"]:
            hid = record["hospital_id"]
            if hid not in hospitals:
                hospitals[hid] = {"hospital_name": record["hospital_name"]}
            hospitals[hid][cpt_code] = {
                "description":     data["description"],
                "negotiated_rate": record["negotiated_rate"],
            }

    return hospitals
