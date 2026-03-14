import json
from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, Text, DateTime, ForeignKey, Enum as SAEnum
from sqlalchemy.orm import relationship
from database import Base

_utcnow = lambda: datetime.now(timezone.utc)  # noqa: E731


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    external_id = Column(String(64), unique=True, nullable=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), nullable=True)
    plan_name = Column(String(120), default="Cigna PPO")
    deductible_remaining = Column(Float, default=500.0)
    coinsurance_rate = Column(Float, default=0.20)
    copay = Column(Float, default=0.0)
    out_of_pocket_max = Column(Float, default=8000.0)
    state = Column(String(2), default="NY")
    created_at = Column(DateTime, default=_utcnow)

    results = relationship("CompareResult", back_populates="patient", cascade="all, delete-orphan")


class PipelineRun(Base):
    __tablename__ = "pipeline_runs"

    id = Column(Integer, primary_key=True, index=True)
    status = Column(SAEnum("pending", "running", "completed", "failed", name="run_status"), default="pending")
    episode_key = Column(String(64), nullable=True)
    patient_count = Column(Integer, default=0)
    processed_count = Column(Integer, default=0)
    progress_pct = Column(Float, default=0.0)
    started_at = Column(DateTime, default=_utcnow)
    completed_at = Column(DateTime, nullable=True)
    error_msg = Column(Text, nullable=True)
    total_savings = Column(Float, default=0.0)

    results = relationship("CompareResult", back_populates="pipeline_run", cascade="all, delete-orphan")


class CompareResult(Base):
    __tablename__ = "compare_results"

    id = Column(Integer, primary_key=True, index=True)
    pipeline_run_id = Column(Integer, ForeignKey("pipeline_runs.id"), nullable=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    episode_key = Column(String(64), nullable=False)
    recommended_hospital = Column(String(200), nullable=True)
    savings = Column(Float, default=0.0)
    total_patient_cost = Column(Float, default=0.0)
    total_insurer_cost = Column(Float, default=0.0)
    result_json = Column(Text, nullable=True)
    created_at = Column(DateTime, default=_utcnow)

    pipeline_run = relationship("PipelineRun", back_populates="results")
    patient = relationship("Patient", back_populates="results")

    def set_result(self, data: dict):
        self.result_json = json.dumps(data)

    def get_result(self) -> dict:
        return json.loads(self.result_json) if self.result_json else {}
