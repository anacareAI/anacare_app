"""
ingestion/s3_uploader.py

Uploads processed CPT rate JSON files to AnaCare's S3 bucket.
Run this after cms_ingestor.py has written files to ./data/processed/

Usage:
  python -m ingestion.s3_uploader                          # upload all files in ./data/processed/
  python -m ingestion.s3_uploader --prefix cigna           # upload to cigna/ prefix
  python -m ingestion.s3_uploader --file cpt_27447.json    # upload single file
  python -m ingestion.s3_uploader --dry-run                # preview without uploading
"""

import boto3
import json
import argparse
import os
from pathlib import Path
from botocore.exceptions import ClientError

BUCKET_NAME  = "anacare-payers"
DEFAULT_PREFIX = "demo"
PROCESSED_DIR  = Path("./data/processed")


def upload_file(s3_client, local_path: Path, bucket: str, s3_key: str, dry_run: bool = False) -> bool:
    """
    Uploads a single file to S3.

    Returns True on success, False on failure.
    """
    if dry_run:
        print(f"  [dry-run] Would upload {local_path.name} → s3://{bucket}/{s3_key}")
        return True

    try:
        s3_client.upload_file(
            str(local_path),
            bucket,
            s3_key,
            ExtraArgs={"ContentType": "application/json"},
        )
        print(f"  ✓ Uploaded {local_path.name} → s3://{bucket}/{s3_key}")
        return True
    except ClientError as e:
        print(f"  ✗ Failed to upload {local_path.name}: {e}")
        return False


def upload_all(prefix: str = DEFAULT_PREFIX, dry_run: bool = False):
    """
    Uploads all JSON files in ./data/processed/ to S3.
    """
    if not PROCESSED_DIR.exists():
        print(f"No processed files found at {PROCESSED_DIR}")
        print("Run cms_ingestor.py first to generate rate files.")
        return

    files = list(PROCESSED_DIR.glob("*.json"))
    if not files:
        print(f"No JSON files found in {PROCESSED_DIR}")
        return

    print(f"\n── Uploading {len(files)} files to s3://{BUCKET_NAME}/{prefix}/")
    s3 = boto3.client("s3")

    succeeded = 0
    failed    = 0

    for filepath in sorted(files):
        s3_key = f"{prefix}/{filepath.name}"
        ok = upload_file(s3, filepath, BUCKET_NAME, s3_key, dry_run=dry_run)
        if ok:
            succeeded += 1
        else:
            failed += 1

    print(f"\n  {succeeded} uploaded, {failed} failed")
    if not dry_run and succeeded > 0:
        print(f"  Files live at s3://{BUCKET_NAME}/{prefix}/")


def upload_single(filename: str, prefix: str = DEFAULT_PREFIX, dry_run: bool = False):
    """
    Uploads a single named file from ./data/processed/
    """
    filepath = PROCESSED_DIR / filename
    if not filepath.exists():
        print(f"File not found: {filepath}")
        return

    s3     = boto3.client("s3")
    s3_key = f"{prefix}/{filename}"
    upload_file(s3, filepath, BUCKET_NAME, s3_key, dry_run=dry_run)


def verify_upload(prefix: str = DEFAULT_PREFIX):
    """
    Lists all files currently in the S3 prefix and prints their sizes.
    Use this to confirm uploads succeeded.
    """
    s3 = boto3.client("s3")
    print(f"\n── Verifying s3://{BUCKET_NAME}/{prefix}/")

    try:
        response = s3.list_objects_v2(Bucket=BUCKET_NAME, Prefix=prefix + "/")
        objects  = response.get("Contents", [])

        if not objects:
            print("  No files found")
            return

        for obj in objects:
            size_kb = round(obj["Size"] / 1024, 1)
            print(f"  {obj['Key']:<50} {size_kb} KB")

        print(f"\n  {len(objects)} files in bucket")

    except ClientError as e:
        print(f"  Error listing bucket: {e}")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Upload processed CPT rate files to S3")
    parser.add_argument("--prefix",  default=DEFAULT_PREFIX, help=f"S3 prefix (default: {DEFAULT_PREFIX})")
    parser.add_argument("--file",    help="Upload a single file by name e.g. cpt_27447.json")
    parser.add_argument("--dry-run", action="store_true", help="Preview without uploading")
    parser.add_argument("--verify",  action="store_true", help="List files currently in S3")
    args = parser.parse_args()

    if args.verify:
        verify_upload(prefix=args.prefix)
    elif args.file:
        upload_single(args.file, prefix=args.prefix, dry_run=args.dry_run)
    else:
        upload_all(prefix=args.prefix, dry_run=args.dry_run)
