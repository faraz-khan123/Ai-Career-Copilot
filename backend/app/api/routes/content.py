from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
import copy

from app.db.database import get_db
from app.db.models import User, AnalysisReport, Resume, JobDescription
from app.api.deps import get_current_user
from app.schemas.analysis import ContentGenerateRequest
from app.services.llm import LLMNotConfigured, LLMRateLimited, LLMAuthError
from app.agents.roadmap import generate_roadmap
from app.agents.resume_suggestions import generate_resume_suggestions
from app.agents.cover_letter import generate_cover_letter
from app.agents.project_recommendations import generate_project_recommendations
from app.agents.skill_gap import enrich_skill_gaps

router = APIRouter(prefix="/api/content", tags=["content"])


def _load_report_context(report_id: int, db: Session, current_user: User):
    """Fetches the report + its resume/JD snapshots, or raises a clean 404/400."""
    report = (
        db.query(AnalysisReport)
        .filter(AnalysisReport.id == report_id, AnalysisReport.user_id == current_user.id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found.")

    resume = db.query(Resume).filter(Resume.id == report.resume_id).first()
    jd = db.query(JobDescription).filter(JobDescription.id == report.jd_id).first()

    if not resume or not resume.parsed_json or not jd or not jd.parsed_json:
        raise HTTPException(
            status_code=400,
            detail="This report is missing parsed resume/job data — please re-run the analysis first.",
        )
    return report, resume, jd


def _handle_llm_errors(fn, *args, **kwargs):
    try:
        return fn(*args, **kwargs)
    except LLMNotConfigured as e:
        raise HTTPException(status_code=400, detail=str(e))
    except LLMRateLimited as e:
        raise HTTPException(status_code=429, detail=str(e))
    except LLMAuthError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=502, detail=f"AI generation failed: {e}")


@router.post("/roadmap")
def create_roadmap(
    payload: ContentGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report, resume, jd = _load_report_context(payload.report_id, db, current_user)
    skill_gap = (report.missing_skills_json or {}).get("skill_gap", {})

    result = _handle_llm_errors(generate_roadmap, resume.parsed_json, jd.parsed_json, skill_gap)

    report.roadmap_json = result
    db.commit()
    return {"roadmap": result}


@router.post("/resume-suggestions")
def create_resume_suggestions(
    payload: ContentGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report, resume, jd = _load_report_context(payload.report_id, db, current_user)

    result = _handle_llm_errors(generate_resume_suggestions, resume.parsed_json, jd.parsed_json)

    report.resume_suggestions_json = result
    db.commit()
    return {"resume_suggestions": result}


@router.post("/cover-letter")
def create_cover_letter(
    payload: ContentGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report, resume, jd = _load_report_context(payload.report_id, db, current_user)

    result = _handle_llm_errors(generate_cover_letter, resume.parsed_json, jd.parsed_json)

    report.cover_letter_text = result.get("cover_letter")
    db.commit()
    return {"cover_letter": report.cover_letter_text}


@router.post("/project-recommendations")
def create_project_recommendations(
    payload: ContentGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report, resume, jd = _load_report_context(payload.report_id, db, current_user)
    skill_gap = (report.missing_skills_json or {}).get("skill_gap", {})

    result = _handle_llm_errors(generate_project_recommendations, resume.parsed_json, jd.parsed_json, skill_gap)

    report.project_recommendations_json = result
    db.commit()
    return {"project_recommendations": result}


@router.post("/skill-gap-explanations")
def create_skill_gap_explanations(
    payload: ContentGenerateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    report, resume, jd = _load_report_context(payload.report_id, db, current_user)
    # Deep copy BEFORE touching anything — mutating the loaded JSON value in place would
    # make SQLAlchemy's before/after comparison see "no change" and silently skip the UPDATE.
    missing_skills_json = copy.deepcopy(report.missing_skills_json) if report.missing_skills_json else {}
    skill_gap = missing_skills_json.get("skill_gap", {})

    if not skill_gap.get("ranked_gaps"):
        raise HTTPException(status_code=400, detail="No skill gaps to explain for this report.")

    result = _handle_llm_errors(enrich_skill_gaps, skill_gap, jd.parsed_json)

    missing_skills_json["skill_gap"] = result
    report.missing_skills_json = missing_skills_json
    db.commit()
    return {"skill_gap": result}
