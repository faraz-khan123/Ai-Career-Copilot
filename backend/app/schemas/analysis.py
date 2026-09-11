from datetime import datetime
from pydantic import BaseModel


class ResumeOut(BaseModel):
    id: int
    file_path: str
    parsed_json: dict | None = None
    uploaded_at: datetime

    class Config:
        from_attributes = True


class JobDescriptionCreate(BaseModel):
    raw_text: str


class JobDescriptionOut(BaseModel):
    id: int
    raw_text: str
    parsed_json: dict | None = None
    created_at: datetime

    class Config:
        from_attributes = True


class AnalysisRunRequest(BaseModel):
    resume_id: int
    jd_id: int


class AnalysisReportOut(BaseModel):
    id: int
    resume_id: int
    jd_id: int
    ats_score: float | None = None
    match_score: float | None = None
    missing_skills_json: dict | None = None
    roadmap_json: dict | None = None
    resume_suggestions_json: dict | None = None
    cover_letter_text: str | None = None
    project_recommendations_json: dict | None = None
    created_at: datetime
    resume_snapshot: dict | None = None  # the parsed resume, so the UI can show "Resume Analysis" on its own
    jd_snapshot: dict | None = None      # the parsed job description, so the UI can show "JD Analysis" on its own

    class Config:
        from_attributes = True


class ContentGenerateRequest(BaseModel):
    report_id: int
