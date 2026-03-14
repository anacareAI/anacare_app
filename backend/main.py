import sys
import csv
import io
import asyncio
import logging
import time
from pathlib import Path
from typing import Optional
from datetime import datetime, timezone

sys.path.insert(0, str(Path(__file__).resolve().parent / "anacare_product"))

from fastapi import FastAPI, HTTPException, Depends, BackgroundTasks, Query, UploadFile, File, WebSocket, WebSocketDisconnect, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from config import LOG_LEVEL
from database import get_db, init_db
from models import Patient, PipelineRun, CompareResult
from seed import seed_patients
from auth import verify_clerk_token
from pipeline import run_batch_pipeline, register_ws, unregister_ws

from core.comparator import compare_providers
from rules.schema import EPISODE_DEFINITIONS, VALID_CPT_CODES
from tests.mock_data import build_mock_hospital_rates

# ── Logging ──────────────────────────────────────────────────────────────────

logging.basicConfig(
    level=getattr(logging, LOG_LEVEL, logging.INFO),
    format="%(asctime)s  %(levelname)-5s  %(name)s  %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("anacare")

# ── App ──────────────────────────────────────────────────────────────────────

app = FastAPI(title="AnaCare API", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start = time.time()
    response = await call_next(request)
    elapsed = round((time.time() - start) * 1000, 1)
    logger.info(f"{request.method} {request.url.path} → {response.status_code} ({elapsed}ms)")
    return response


@app.on_event("startup")
def on_startup():
    logger.info("Initializing database...")
    init_db()
    seed_patients()
    logger.info("AnaCare API ready")


# ── Schemas ──────────────────────────────────────────────────────────────────

class CompareRequest(BaseModel):
    episode_key: str
    deductible_remaining: float = 500.0
    coinsurance_rate: float = 0.20
    episode_copay: float = 0.0
    out_of_pocket_max: float = 0.0


class PatientCreate(BaseModel):
    name: str
    email: Optional[str] = None
    external_id: Optional[str] = None
    plan_name: str = "Cigna PPO"
    deductible_remaining: float = 500.0
    coinsurance_rate: float = 0.20
    copay: float = 0.0
    out_of_pocket_max: float = 8000.0
    state: str = "NY"


class PipelineRunRequest(BaseModel):
    episode_key: Optional[str] = None


# ── Health ───────────────────────────────────────────────────────────────────

@app.get("/health")
def health():
    return {"status": "ok", "version": "0.2.0"}


# ── Episodes / CPT / Hospitals ───────────────────────────────────────────────

@app.get("/api/episodes")
def list_episodes():
    return [
        {
            "key": key,
            "name": ep["description"],
            "primary_cpt": ep["primary_cpt"],
            "cpt_codes": ep["cpt_codes"],
        }
        for key, ep in EPISODE_DEFINITIONS.items()
    ]


@app.get("/api/cpt-codes")
def list_cpt_codes():
    return [
        {"code": code, "description": desc}
        for code, desc in VALID_CPT_CODES.items()
    ]


@app.get("/api/hospitals")
def list_hospitals():
    all_cpt = [c for c in VALID_CPT_CODES if c in build_mock_hospital_rates(list(VALID_CPT_CODES.keys()))]
    rates = build_mock_hospital_rates(list(VALID_CPT_CODES.keys()))
    hospitals = []
    for hid, data in rates.items():
        cpt_rates = {k: v for k, v in data.items() if k != "hospital_name"}
        total_rate = sum(r.get("negotiated_rate", 0) for r in cpt_rates.values())
        hospitals.append({
            "hospital_id": hid,
            "hospital_name": data["hospital_name"],
            "state": "NY" if "NY" in hid or hid.startswith("NYP") or hid.startswith("MSH") else "CA",
            "cpt_count": len(cpt_rates),
            "avg_negotiated_rate": round(total_rate / max(len(cpt_rates), 1), 2),
        })
    return hospitals


# ── Compare ──────────────────────────────────────────────────────────────────

@app.post("/api/compare")
def compare(req: CompareRequest):
    if req.episode_key not in EPISODE_DEFINITIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unknown episode '{req.episode_key}'. Valid: {list(EPISODE_DEFINITIONS.keys())}",
        )

    ep = EPISODE_DEFINITIONS[req.episode_key]
    cpt_codes = ep["cpt_codes"]
    hospital_rates = build_mock_hospital_rates(cpt_codes)

    results = compare_providers(
        cpt_codes=cpt_codes,
        hospital_rates=hospital_rates,
        deductible_remaining=req.deductible_remaining,
        coinsurance_rate=req.coinsurance_rate,
        episode_copay=req.episode_copay,
    )

    return {
        "episode_key": req.episode_key,
        "episode_name": ep["description"],
        "cpt_codes": cpt_codes,
        "results": results,
    }


# ── Rate data ────────────────────────────────────────────────────────────────

@app.get("/api/rates")
def list_rates(
    cpt_code: Optional[str] = None,
    hospital_id: Optional[str] = None,
    state: Optional[str] = None,
):
    all_cpt = list(VALID_CPT_CODES.keys())
    hospital_rates = build_mock_hospital_rates(all_cpt)
    rows = []
    for hid, data in hospital_rates.items():
        h_name = data["hospital_name"]
        h_state = "NY" if hid in ("NYP_001", "MSHS_001") else "CA"
        if state and h_state != state.upper():
            continue
        if hospital_id and hid != hospital_id:
            continue
        for code, rate_data in data.items():
            if code == "hospital_name":
                continue
            if cpt_code and code != cpt_code:
                continue
            rows.append({
                "hospital_id": hid,
                "hospital_name": h_name,
                "state": h_state,
                "cpt_code": code,
                "description": rate_data.get("description", VALID_CPT_CODES.get(code, "")),
                "negotiated_rate": rate_data["negotiated_rate"],
            })
    rows.sort(key=lambda r: (r["cpt_code"], r["negotiated_rate"]))
    return rows


# ── Patients ─────────────────────────────────────────────────────────────────

@app.get("/api/patients")
def list_patients(
    search: Optional[str] = None,
    state: Optional[str] = None,
    plan: Optional[str] = None,
    skip: int = 0,
    limit: int = 50,
    db: Session = Depends(get_db),
):
    q = db.query(Patient)
    if search:
        q = q.filter(Patient.name.ilike(f"%{search}%"))
    if state:
        q = q.filter(Patient.state == state.upper())
    if plan:
        q = q.filter(Patient.plan_name.ilike(f"%{plan}%"))
    total = q.count()
    patients = q.offset(skip).limit(limit).all()
    return {
        "total": total,
        "skip": skip,
        "limit": limit,
        "items": [
            {
                "id": p.id,
                "external_id": p.external_id,
                "name": p.name,
                "email": p.email,
                "plan_name": p.plan_name,
                "deductible_remaining": p.deductible_remaining,
                "coinsurance_rate": p.coinsurance_rate,
                "copay": p.copay,
                "out_of_pocket_max": p.out_of_pocket_max,
                "state": p.state,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in patients
        ],
    }


@app.get("/api/patients/{patient_id}")
def get_patient(patient_id: int, db: Session = Depends(get_db)):
    p = db.query(Patient).get(patient_id)
    if not p:
        raise HTTPException(status_code=404, detail="Patient not found")
    history = (
        db.query(CompareResult)
        .filter(CompareResult.patient_id == patient_id)
        .order_by(CompareResult.created_at.desc())
        .limit(20)
        .all()
    )
    return {
        "id": p.id,
        "external_id": p.external_id,
        "name": p.name,
        "email": p.email,
        "plan_name": p.plan_name,
        "deductible_remaining": p.deductible_remaining,
        "coinsurance_rate": p.coinsurance_rate,
        "copay": p.copay,
        "out_of_pocket_max": p.out_of_pocket_max,
        "state": p.state,
        "created_at": p.created_at.isoformat() if p.created_at else None,
        "history": [
            {
                "id": r.id,
                "episode_key": r.episode_key,
                "recommended_hospital": r.recommended_hospital,
                "savings": r.savings,
                "total_patient_cost": r.total_patient_cost,
                "total_insurer_cost": r.total_insurer_cost,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in history
        ],
    }


@app.post("/api/patients")
def create_patient(body: PatientCreate, db: Session = Depends(get_db)):
    p = Patient(**body.model_dump())
    db.add(p)
    db.commit()
    db.refresh(p)
    logger.info(f"Created patient {p.id}: {p.name}")
    return {"id": p.id, "name": p.name}


@app.delete("/api/patients/{patient_id}")
def delete_patient(patient_id: int, db: Session = Depends(get_db)):
    p = db.query(Patient).get(patient_id)
    if not p:
        raise HTTPException(status_code=404, detail="Patient not found")
    db.delete(p)
    db.commit()
    return {"deleted": patient_id}


@app.post("/api/patients/import")
async def import_patients(file: UploadFile = File(...), db: Session = Depends(get_db)):
    content = await file.read()
    reader = csv.DictReader(io.StringIO(content.decode("utf-8")))
    created = 0
    errors = []
    for i, row in enumerate(reader, start=2):
        try:
            p = Patient(
                name=row["name"],
                email=row.get("email", ""),
                plan_name=row.get("plan_name", "Cigna PPO"),
                deductible_remaining=float(row.get("deductible_remaining", 500)),
                coinsurance_rate=float(row.get("coinsurance_rate", 0.20)),
                copay=float(row.get("copay", 0)),
                out_of_pocket_max=float(row.get("out_of_pocket_max", 8000)),
                state=row.get("state", "NY"),
                external_id=row.get("external_id"),
            )
            db.add(p)
            created += 1
        except Exception as e:
            errors.append({"row": i, "error": str(e)})
    db.commit()
    logger.info(f"CSV import: {created} patients created, {len(errors)} errors")
    return {"created": created, "errors": errors}


# ── Pipeline ─────────────────────────────────────────────────────────────────

@app.post("/api/pipeline/run")
async def start_pipeline(
    body: PipelineRunRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
):
    run = PipelineRun(
        episode_key=body.episode_key,
        status="pending",
    )
    db.add(run)
    db.commit()
    db.refresh(run)
    logger.info(f"Pipeline run {run.id} queued (episode={body.episode_key or 'all'})")

    background_tasks.add_task(
        _run_pipeline_async, run.id, body.episode_key
    )
    return {
        "run_id": run.id,
        "status": "pending",
        "episode_key": body.episode_key,
    }


async def _run_pipeline_async(run_id: int, episode_key: Optional[str]):
    from database import SessionLocal
    db = SessionLocal()
    try:
        await run_batch_pipeline(db, run_id, episode_key)
    finally:
        db.close()


@app.get("/api/pipeline/runs")
def list_pipeline_runs(limit: int = 20, db: Session = Depends(get_db)):
    runs = db.query(PipelineRun).order_by(PipelineRun.started_at.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "status": r.status,
            "episode_key": r.episode_key,
            "patient_count": r.patient_count,
            "processed_count": r.processed_count,
            "progress_pct": r.progress_pct,
            "total_savings": r.total_savings,
            "started_at": r.started_at.isoformat() if r.started_at else None,
            "completed_at": r.completed_at.isoformat() if r.completed_at else None,
            "error_msg": r.error_msg,
        }
        for r in runs
    ]


@app.get("/api/pipeline/runs/{run_id}")
def get_pipeline_run(run_id: int, db: Session = Depends(get_db)):
    r = db.query(PipelineRun).get(run_id)
    if not r:
        raise HTTPException(status_code=404, detail="Pipeline run not found")
    return {
        "id": r.id,
        "status": r.status,
        "episode_key": r.episode_key,
        "patient_count": r.patient_count,
        "processed_count": r.processed_count,
        "progress_pct": r.progress_pct,
        "total_savings": r.total_savings,
        "started_at": r.started_at.isoformat() if r.started_at else None,
        "completed_at": r.completed_at.isoformat() if r.completed_at else None,
        "error_msg": r.error_msg,
    }


# ── Export ───────────────────────────────────────────────────────────────────

@app.get("/api/export/report/{episode_key}")
def export_report(episode_key: str, format: str = "csv"):
    if episode_key not in EPISODE_DEFINITIONS:
        raise HTTPException(status_code=400, detail=f"Unknown episode: {episode_key}")

    ep = EPISODE_DEFINITIONS[episode_key]
    cpt_codes = ep["cpt_codes"]
    hospital_rates = build_mock_hospital_rates(cpt_codes)

    results = compare_providers(
        cpt_codes=cpt_codes,
        hospital_rates=hospital_rates,
        deductible_remaining=500,
        coinsurance_rate=0.20,
    )

    if format == "json":
        return {
            "episode_key": episode_key,
            "episode_name": ep["description"],
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "results": results,
        }

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow([
        "Rank", "Hospital", "Negotiated Rate", "Insurer Pays",
        "Patient Pays", "Savings vs Highest",
    ])
    for i, r in enumerate(results, 1):
        writer.writerow([
            i,
            r["hospital_name"],
            f"${r['total_negotiated_rate']:,.2f}",
            f"${r['total_insurer_responsibility']:,.2f}",
            f"${r['total_patient_responsibility']:,.2f}",
            f"${r['savings_vs_highest']:,.2f}",
        ])

    buf.seek(0)
    filename = f"anacare_{episode_key}_report.csv"
    return StreamingResponse(
        buf,
        media_type="text/csv",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


# ── WebSocket ────────────────────────────────────────────────────────────────

@app.websocket("/ws/pipeline")
async def websocket_pipeline(ws: WebSocket):
    await ws.accept()
    register_ws(ws)
    logger.info("WebSocket client connected")
    try:
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        unregister_ws(ws)
        logger.info("WebSocket client disconnected")
