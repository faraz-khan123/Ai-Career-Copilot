import os
import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import User, Resume, JobDescription
from app.api.deps import get_current_user
from app.schemas.analysis import ResumeOut, JobDescriptionCreate, JobDescriptionOut
from app.services.pdf_extract import extract_text_from_file, UnsupportedFileType

router = APIRouter(prefix="/api", tags=["resumes"])

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(__file__)))), "uploads", "resumes")
ALLOWED_EXTENSIONS = {".pdf", ".txt"}
MAX_FILE_SIZE_MB = 5


@router.post("/resumes/upload", response_model=ResumeOut, status_code=201)
async def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(status_code=400, detail="Only .pdf and .txt files are supported right now.")

    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise HTTPException(status_code=400, detail=f"File too large — max {MAX_FILE_SIZE_MB}MB.")

    user_dir = os.path.join(UPLOAD_DIR, str(current_user.id))
    os.makedirs(user_dir, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(user_dir, stored_name)
    with open(file_path, "wb") as f:
        f.write(contents)

    # Fail fast if the file can't be read as text, so the user isn't left with a broken record.
    try:
        extract_text_from_file(file_path)
    except (UnsupportedFileType, ValueError) as e:
        os.remove(file_path)
        raise HTTPException(status_code=400, detail=str(e))

    resume = Resume(user_id=current_user.id, file_path=file_path, parsed_json=None)
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume


@router.get("/resumes", response_model=list[ResumeOut])
def list_resumes(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.uploaded_at.desc())
        .all()
    )


@router.post("/job-descriptions", response_model=JobDescriptionOut, status_code=201)
def create_job_description(
    payload: JobDescriptionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if len(payload.raw_text.strip()) < 30:
        raise HTTPException(status_code=400, detail="Job description text looks too short — please paste the full posting.")

    jd = JobDescription(user_id=current_user.id, raw_text=payload.raw_text, parsed_json=None)
    db.add(jd)
    db.commit()
    db.refresh(jd)
    return jd


@router.get("/job-descriptions", response_model=list[JobDescriptionOut])
def list_job_descriptions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return (
        db.query(JobDescription)
        .filter(JobDescription.user_id == current_user.id)
        .order_by(JobDescription.created_at.desc())
        .all()
    )
