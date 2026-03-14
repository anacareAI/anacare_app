import asyncio
import json
import logging
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy.orm import Session

from models import Patient, PipelineRun, CompareResult
from core.comparator import compare_providers
from rules.schema import EPISODE_DEFINITIONS
from tests.mock_data import build_mock_hospital_rates

logger = logging.getLogger("anacare.pipeline")

_ws_clients: list = []


def register_ws(ws):
    _ws_clients.append(ws)


def unregister_ws(ws):
    if ws in _ws_clients:
        _ws_clients.remove(ws)


async def _broadcast(event: dict):
    dead = []
    for ws in _ws_clients:
        try:
            await ws.send_json(event)
        except Exception:
            dead.append(ws)
    for ws in dead:
        unregister_ws(ws)


async def run_batch_pipeline(
    db: Session,
    run_id: int,
    episode_key: Optional[str] = None,
):
    """
    Process all patients against one or all episodes.
    Updates PipelineRun progress and broadcasts via WebSocket.
    """
    run = db.query(PipelineRun).get(run_id)
    if not run:
        return

    run.status = "running"
    db.commit()

    episodes = (
        {episode_key: EPISODE_DEFINITIONS[episode_key]}
        if episode_key and episode_key in EPISODE_DEFINITIONS
        else EPISODE_DEFINITIONS
    )
    patients = db.query(Patient).all()
    total = len(patients) * len(episodes)
    run.patient_count = len(patients)
    db.commit()

    processed = 0
    total_savings = 0.0

    await _broadcast({"type": "started", "run_id": run_id, "total": total})

    try:
        for ep_key, ep_def in episodes.items():
            cpt_codes = ep_def["cpt_codes"]
            hospital_rates = build_mock_hospital_rates(cpt_codes)

            for patient in patients:
                results = compare_providers(
                    cpt_codes=cpt_codes,
                    hospital_rates=hospital_rates,
                    deductible_remaining=patient.deductible_remaining,
                    coinsurance_rate=patient.coinsurance_rate,
                    episode_copay=patient.copay,
                )

                best = results[0] if results else {}
                savings = best.get("savings_vs_highest", 0.0)
                total_savings += savings

                cr = CompareResult(
                    pipeline_run_id=run_id,
                    patient_id=patient.id,
                    episode_key=ep_key,
                    recommended_hospital=best.get("hospital_name", ""),
                    savings=savings,
                    total_patient_cost=best.get("total_patient_responsibility", 0),
                    total_insurer_cost=best.get("total_insurer_responsibility", 0),
                    result_json=json.dumps(results),
                )
                db.add(cr)

                processed += 1
                pct = round(processed / total * 100, 1) if total else 100
                run.processed_count = processed
                run.progress_pct = pct
                db.commit()

                await _broadcast({
                    "type": "progress",
                    "run_id": run_id,
                    "progress_pct": pct,
                    "processed": processed,
                    "total": total,
                    "message": f"Processing {patient.name} — {ep_def['description']}",
                })

                await asyncio.sleep(0.05)

        run.status = "completed"
        run.completed_at = datetime.now(timezone.utc)
        run.total_savings = round(total_savings, 2)
        db.commit()

        await _broadcast({
            "type": "complete",
            "run_id": run_id,
            "total_savings": run.total_savings,
            "processed": processed,
        })
        logger.info(f"Pipeline run {run_id} completed: {processed} comparisons, ${total_savings:,.2f} savings")

    except Exception as e:
        run.status = "failed"
        run.error_msg = str(e)
        run.completed_at = datetime.now(timezone.utc)
        db.commit()
        logger.error(f"Pipeline run {run_id} failed: {e}")

        await _broadcast({
            "type": "error",
            "run_id": run_id,
            "error": str(e),
        })
