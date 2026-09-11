from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import User, Resume, JobDescription, AnalysisReport
from app.api.deps import get_current_user
from app.schemas.analysis import AnalysisRunRequest, AnalysisReportOut
from app.services.pdf_extract import extract_text_from_file
from app.services.llm import LLMNotConfigured, LLMRateLimited, LLMAuthError
from app.services.vector_store import upsert_document
from app.agents.graph import run_analysis_pipeline

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


def _build_report_response(report: AnalysisReport, db: Session) -> AnalysisReportOut:
    """Attaches the resume/JD parsed snapshots to a report so the UI can render
    'Resume Analysis' and 'Job Description Analysis' as their own sections."""
    resume = db.query(Resume).filter(Resume.id == report.resume_id).first()
    jd = db.query(JobDescription).filter(JobDescription.id == report.jd_id).first()

    data = AnalysisReportOut.model_validate(report).model_dump()
    data["resume_snapshot"] = resume.parsed_json if resume else None
    data["jd_snapshot"] = jd.parsed_json if jd else None
    return AnalysisReportOut(**data)


@router.post("/run", response_model=AnalysisReportOut, status_code=201)
def run_analysis(
    payload: AnalysisRunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resume = (
        db.query(Resume)
        .filter(Resume.id == payload.resume_id, Resume.user_id == current_user.id)
        .first()
    )
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found.")

    jd = (
        db.query(JobDescription)
        .filter(JobDescription.id == payload.jd_id, JobDescription.user_id == current_user.id)
        .first()
    )
    if not jd:
        raise HTTPException(status_code=404, detail="Job description not found.")

    resume_text = extract_text_from_file(resume.file_path)

    try:
        result = run_analysis_pipeline(resume_text=resume_text, jd_text=jd.raw_text)
    except LLMNotConfigured as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LLMRateLimited as e:
        raise HTTPException(status_code=429, detail=str(e))
    except LLMAuthError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except ValueError as e:
        # e.g. the model didn't return valid JSON
        raise HTTPException(status_code=502, detail=f"AI analysis failed: {e}")

    # Persist the structured parses back onto the resume/JD rows so we don't re-parse next time.
    resume.parsed_json = result["resume_json"]
    jd.parsed_json = result["jd_json"]

    report = AnalysisReport(
        user_id=current_user.id,
        resume_id=resume.id,
        jd_id=jd.id,
        ats_score=result["ats_result"]["score"],
        match_score=result["match_result"]["score"],
        missing_skills_json={
            "ats_issues": result["ats_result"]["issues"],
            "match_detail": result["match_result"],
            "skill_gap": result["skill_gap_result"],
        },
        roadmap_json=None,  # generated in Step 3
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    db.refresh(resume)
    db.refresh(jd)

    # Best-effort RAG ingestion — don't fail the whole request if embeddings hiccup.
    try:
        upsert_document(
            collection_name=f"user_{current_user.id}_resumes",
            doc_id_prefix=f"resume_{resume.id}",
            text=resume_text,
            metadata={"resume_id": resume.id, "type": "resume"},
        )
        upsert_document(
            collection_name=f"user_{current_user.id}_jds",
            doc_id_prefix=f"jd_{jd.id}",
            text=jd.raw_text,
            metadata={"jd_id": jd.id, "type": "job_description"},
        )
    except Exception:
        pass

    return _build_report_response(report, db)


@router.get("/{report_id}", response_model=AnalysisReportOut)
def get_report(report_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    report = (
        db.query(AnalysisReport)
        .filter(AnalysisReport.id == report_id, AnalysisReport.user_id == current_user.id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")
    return _build_report_response(report, db)


@router.get("", response_model=list[AnalysisReportOut])
def list_reports(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    reports = (
        db.query(AnalysisReport)
        .filter(AnalysisReport.user_id == current_user.id)
        .order_by(AnalysisReport.created_at.desc())
        .all()
    )
    return [_build_report_response(r, db) for r in reports]
