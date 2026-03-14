from models import Patient
from database import SessionLocal

DEMO_PATIENTS = [
    {"name": "Alice Chen",        "email": "achen@demo.com",     "plan_name": "Cigna PPO",  "deductible_remaining": 500,  "coinsurance_rate": 0.20, "copay": 0,   "out_of_pocket_max": 8000,  "state": "NY"},
    {"name": "Brian Williams",    "email": "bwill@demo.com",     "plan_name": "Cigna PPO",  "deductible_remaining": 1200, "coinsurance_rate": 0.20, "copay": 50,  "out_of_pocket_max": 8000,  "state": "NY"},
    {"name": "Catherine Park",    "email": "cpark@demo.com",     "plan_name": "Aetna PPO",  "deductible_remaining": 0,    "coinsurance_rate": 0.15, "copay": 25,  "out_of_pocket_max": 6500,  "state": "CA"},
    {"name": "David Morales",     "email": "dmorales@demo.com",  "plan_name": "Cigna PPO",  "deductible_remaining": 3000, "coinsurance_rate": 0.30, "copay": 0,   "out_of_pocket_max": 12000, "state": "NY"},
    {"name": "Emily Johnson",     "email": "ejohn@demo.com",     "plan_name": "Aetna PPO",  "deductible_remaining": 750,  "coinsurance_rate": 0.20, "copay": 100, "out_of_pocket_max": 8000,  "state": "CA"},
    {"name": "Frank Rivera",      "email": "frivera@demo.com",   "plan_name": "Cigna HDHP", "deductible_remaining": 5000, "coinsurance_rate": 0.10, "copay": 0,   "out_of_pocket_max": 7000,  "state": "NY"},
    {"name": "Grace Kim",         "email": "gkim@demo.com",      "plan_name": "Cigna PPO",  "deductible_remaining": 200,  "coinsurance_rate": 0.20, "copay": 0,   "out_of_pocket_max": 8000,  "state": "CA"},
    {"name": "Henry Nakamura",    "email": "hnaka@demo.com",     "plan_name": "Aetna PPO",  "deductible_remaining": 1500, "coinsurance_rate": 0.25, "copay": 50,  "out_of_pocket_max": 9000,  "state": "NY"},
    {"name": "Isabel Rodriguez",  "email": "irodr@demo.com",     "plan_name": "Cigna PPO",  "deductible_remaining": 0,    "coinsurance_rate": 0.20, "copay": 0,   "out_of_pocket_max": 8000,  "state": "CA"},
    {"name": "James O'Brien",     "email": "jobrien@demo.com",   "plan_name": "Cigna HDHP", "deductible_remaining": 4000, "coinsurance_rate": 0.10, "copay": 0,   "out_of_pocket_max": 7000,  "state": "NY"},
    {"name": "Karen Washington",  "email": "kwash@demo.com",     "plan_name": "Aetna PPO",  "deductible_remaining": 900,  "coinsurance_rate": 0.15, "copay": 75,  "out_of_pocket_max": 6500,  "state": "CA"},
    {"name": "Leo Patel",         "email": "lpatel@demo.com",    "plan_name": "Cigna PPO",  "deductible_remaining": 2500, "coinsurance_rate": 0.20, "copay": 0,   "out_of_pocket_max": 8000,  "state": "NY"},
    {"name": "Maria Santos",      "email": "msantos@demo.com",   "plan_name": "Cigna PPO",  "deductible_remaining": 100,  "coinsurance_rate": 0.20, "copay": 25,  "out_of_pocket_max": 8000,  "state": "CA"},
    {"name": "Nathan Foster",     "email": "nfoster@demo.com",   "plan_name": "Aetna PPO",  "deductible_remaining": 1800, "coinsurance_rate": 0.25, "copay": 0,   "out_of_pocket_max": 9000,  "state": "NY"},
    {"name": "Olivia Tran",       "email": "otran@demo.com",     "plan_name": "Cigna HDHP", "deductible_remaining": 6000, "coinsurance_rate": 0.10, "copay": 0,   "out_of_pocket_max": 7000,  "state": "CA"},
    {"name": "Paul Gutierrez",    "email": "pgutz@demo.com",     "plan_name": "Cigna PPO",  "deductible_remaining": 350,  "coinsurance_rate": 0.20, "copay": 50,  "out_of_pocket_max": 8000,  "state": "NY"},
    {"name": "Quinn Edwards",     "email": "qedwards@demo.com",  "plan_name": "Aetna PPO",  "deductible_remaining": 2200, "coinsurance_rate": 0.15, "copay": 0,   "out_of_pocket_max": 6500,  "state": "CA"},
    {"name": "Rachel Liu",        "email": "rliu@demo.com",      "plan_name": "Cigna PPO",  "deductible_remaining": 600,  "coinsurance_rate": 0.20, "copay": 0,   "out_of_pocket_max": 8000,  "state": "NY"},
]


def seed_patients():
    db = SessionLocal()
    try:
        if db.query(Patient).count() == 0:
            for p in DEMO_PATIENTS:
                db.add(Patient(**p))
            db.commit()
    finally:
        db.close()
