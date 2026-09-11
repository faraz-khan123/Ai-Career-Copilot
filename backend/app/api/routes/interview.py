import re
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.db.database import get_db
from app.db.models import User, InterviewSession, InterviewAnswer, Resume, JobDescription
from app.api.deps import get_current_user
from app.schemas.interview import (
    InterviewStartRequest,
    InterviewStartResponse,
    InterviewAnswerSubmit,
    InterviewCompleteRequest,
    InterviewSessionOut,
)
from app.services.llm import LLMNotConfigured, LLMRateLimited, LLMAuthError
from app.agents.interview_coach import (
    generate_interview_questions,
    evaluate_interview_answer,
    generate_interview_summary,
)

router = APIRouter(prefix="/api/interview", tags=["interview"])

FILLER_WORDS = ["um", "umm", "uh", "uhh", "like", "you know", "actually", "basically", "sort of", "kind of"]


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


def _count_filler_words(transcript: str) -> int:
    text = transcript.lower()
    return sum(len(re.findall(rf"\b{re.escape(f)}\b", text)) for f in FILLER_WORDS)


@router.post("/start", response_model=InterviewStartResponse, status_code=201)
def start_interview(
    payload: InterviewStartRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    resume = (
        db.query(Resume).filter(Resume.id == payload.resume_id, Resume.user_id == current_user.id).first()
    )
    jd = (
        db.query(JobDescription)
        .filter(JobDescription.id == payload.jd_id, JobDescription.user_id == current_user.id)
        .first()
    )
    if not resume or not jd:
        raise HTTPException(status_code=404, detail="Resume or job description not found.")
    if not resume.parsed_json or not jd.parsed_json:
        raise HTTPException(
            status_code=400,
            detail="Please run the resume/job analysis first, then start the mock interview from there.",
        )

    questions = _handle_llm_errors(
        generate_interview_questions, resume.parsed_json, jd.parsed_json, payload.num_questions
    )
    if not questions:
        raise HTTPException(status_code=502, detail="Couldn't generate interview questions. Please try again.")

    session = InterviewSession(
        user_id=current_user.id,
        resume_id=resume.id,
        jd_id=jd.id,
        status="in_progress",
        questions_json=questions,
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return InterviewStartResponse(session_id=session.id, questions=questions)


@router.post("/answer", status_code=201)
def submit_answer(
    payload: InterviewAnswerSubmit,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == payload.session_id, InterviewSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    if session.status == "completed":
        raise HTTPException(status_code=400, detail="This interview is already completed.")

    questions = session.questions_json or []
    if payload.question_index < 0 or payload.question_index >= len(questions):
        raise HTTPException(status_code=400, detail="Invalid question index.")
    question = questions[payload.question_index]

    transcript = payload.transcript.strip()
    if not transcript:
        raise HTTPException(
            status_code=400,
            detail="No speech was captured for this answer — please try again and speak clearly into your microphone.",
        )

    resume = db.query(Resume).filter(Resume.id == session.resume_id).first()
    jd = db.query(JobDescription).filter(JobDescription.id == session.jd_id).first()

    word_count = len(transcript.split())
    metrics = {
        "wpm": payload.metrics.wpm or 0,
        "word_count": word_count,
        "filler_word_count": _count_filler_words(transcript),
        "duration_seconds": payload.metrics.duration_seconds,
    }

    eval_result = _handle_llm_errors(
        evaluate_interview_answer, question, transcript, resume.parsed_json, jd.parsed_json, metrics
    )

    answer = InterviewAnswer(
        session_id=session.id,
        question=question,
        transcript=transcript,
        scores_json=eval_result,
    )
    db.add(answer)
    db.commit()
    return {"saved": True}


@router.post("/complete", response_model=InterviewSessionOut)
def complete_interview(
    payload: InterviewCompleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    session = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == payload.session_id, InterviewSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")

    answers = (
        db.query(InterviewAnswer)
        .filter(InterviewAnswer.session_id == session.id)
        .order_by(InterviewAnswer.id)
        .all()
    )
    if not answers:
        raise HTTPException(status_code=400, detail="No answers recorded for this interview yet.")

    resume = db.query(Resume).filter(Resume.id == session.resume_id).first()
    jd = db.query(JobDescription).filter(JobDescription.id == session.jd_id).first()

    qa_pairs = [{"question": a.question, "transcript": a.transcript, "scores": a.scores_json} for a in answers]
    summary = _handle_llm_errors(generate_interview_summary, qa_pairs, resume.parsed_json, jd.parsed_json)

    session.summary_json = summary
    session.status = "completed"
    session.completed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(session)
    return session


@router.get("/{session_id}", response_model=InterviewSessionOut)
def get_interview(
    session_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
):
    session = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == current_user.id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    return session


@router.get("", response_model=list[InterviewSessionOut])
def list_interviews(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == current_user.id)
        .order_by(InterviewSession.started_at.desc())
        .all()
    )
