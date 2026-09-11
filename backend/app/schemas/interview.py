from datetime import datetime
from pydantic import BaseModel


class InterviewStartRequest(BaseModel):
    resume_id: int
    jd_id: int
    num_questions: int = 5


class InterviewStartResponse(BaseModel):
    session_id: int
    questions: list[str]


class SpeakingMetrics(BaseModel):
    wpm: float | None = None
    duration_seconds: float | None = None


class InterviewAnswerSubmit(BaseModel):
    session_id: int
    question_index: int
    transcript: str
    metrics: SpeakingMetrics = SpeakingMetrics()


class InterviewCompleteRequest(BaseModel):
    session_id: int


class InterviewAnswerOut(BaseModel):
    question: str
    transcript: str | None = None
    scores_json: dict | None = None

    class Config:
        from_attributes = True


class InterviewSessionOut(BaseModel):
    id: int
    status: str
    started_at: datetime
    completed_at: datetime | None = None
    questions_json: list | None = None
    summary_json: dict | None = None
    answers: list[InterviewAnswerOut] = []

    class Config:
        from_attributes = True
