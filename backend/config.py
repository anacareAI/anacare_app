import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent

USE_LIVE_S3 = os.getenv("USE_LIVE_S3", "false").lower() == "true"
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR / 'anacare.db'}")
S3_BUCKET = os.getenv("S3_BUCKET", "anacare-rates")
S3_PREFIX = os.getenv("S3_PREFIX", "demo")
CLERK_SECRET_KEY = os.getenv("CLERK_SECRET_KEY", "")
AUTH_ENABLED = os.getenv("AUTH_ENABLED", "false").lower() == "true"
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")
