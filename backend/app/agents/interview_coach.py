"""
Interview Coach Agent — generates tailored interview questions, evaluates each
spoken answer, and produces a final consolidated feedback report.

Evaluation deliberately combines two sources for the "confidence" dimension:
  1. A deterministic score from real speaking-pace/filler-word metrics captured
     while the person was actually talking (computed in this module).
  2. The LLM's qualitative read of hedging/assertive language in the transcript.
These are blended so confidence isn't just an LLM guess — it's grounded in what
actually happened during the answer.
"""
from app.services.llm import ask_json

QUESTION_SYSTEM_PROMPT = """You are an experienced interviewer preparing a mock interview for a
specific candidate applying to a specific job. Generate a realistic mix of behavioral and
technical interview questions grounded in the candidate's actual resume and this job's
requirements. Respond with ONLY a JSON object — no prose, no markdown fences — matching
exactly this shape:

{
  "questions": string[]   // ordered list of interview questions: 1-2 warm-up/behavioral
                            // questions first, then technical/role-specific questions grounded
                            // in the job's required skills and the candidate's actual background
}"""


def generate_interview_questions(resume_json: dict, jd_json: dict, num_questions: int = 5) -> list[str]:
    user_prompt = (
        f"Candidate background: {resume_json.get('summary', '')}\n"
        f"Candidate skills: {', '.join(resume_json.get('skills', []))}\n"
        f"Candidate experience: {resume_json.get('experience', [])}\n\n"
        f"Target job title: {jd_json.get('job_title', 'N/A')}\n"
        f"Required skills: {', '.join(jd_json.get('required_skills', []))}\n"
        f"Responsibilities: {', '.join(jd_json.get('responsibilities', []))}\n\n"
        f"Generate exactly {num_questions} questions."
    )
    result = ask_json(system_prompt=QUESTION_SYSTEM_PROMPT, user_prompt=user_prompt)
    questions = result.get("questions", [])
    return questions[:num_questions] if questions else []


ANSWER_SYSTEM_PROMPT = """You are an expert interview coach evaluating one answer from a mock
interview. Be honest but encouraging, like a good coach — not harshly critical. Respond with
ONLY a JSON object — no prose, no markdown fences — matching exactly this shape:

{
  "content_score": number,         // 0-10, how relevant/complete/well-structured the answer is
  "communication_score": number,   // 0-10, clarity and organization of the response
  "grammar_fluency_score": number, // 0-10, English grammar and fluency based on the transcript
  "confidence_signals": number,    // 0-10, based on hedging language, filler phrases, assertiveness in wording
  "feedback": string,              // 2-3 sentences of specific, actionable feedback
  "strength": string,              // one specific thing they did well in this answer
  "improvement": string            // one specific, concrete thing to improve
}"""


def evaluate_interview_answer(
    question: str,
    transcript: str,
    resume_json: dict,
    jd_json: dict,
    speaking_metrics: dict,
) -> dict:
    user_prompt = (
        f"Job title: {jd_json.get('job_title', 'N/A')}\n"
        f"Question asked: {question}\n"
        f"Candidate's spoken answer (transcribed): {transcript}\n\n"
        f"Speaking pace: {speaking_metrics.get('wpm', 'unknown')} words per minute "
        f"(ideal conversational range is roughly 120-160 wpm).\n"
        f"Filler words used ('um', 'uh', 'like', etc.): {speaking_metrics.get('filler_word_count', 0)} "
        f"out of {speaking_metrics.get('word_count', 0)} words."
    )
    result = ask_json(system_prompt=ANSWER_SYSTEM_PROMPT, user_prompt=user_prompt)

    delivery_score = _compute_delivery_score(speaking_metrics)
    llm_confidence = result.get("confidence_signals", delivery_score)
    result["confidence_score"] = round((delivery_score + llm_confidence) / 2, 1)
    result["delivery_metrics"] = {
        "wpm": speaking_metrics.get("wpm"),
        "filler_word_count": speaking_metrics.get("filler_word_count"),
        "word_count": speaking_metrics.get("word_count"),
        "duration_seconds": speaking_metrics.get("duration_seconds"),
        "delivery_score": delivery_score,
    }
    return result


def _compute_delivery_score(metrics: dict) -> float:
    """Deterministic 0-10 score from speaking pace + filler-word ratio."""
    wpm = metrics.get("wpm") or 0
    word_count = metrics.get("word_count") or 0
    filler_count = metrics.get("filler_word_count") or 0

    if word_count == 0:
        return 0.0

    if 120 <= wpm <= 160:
        pace_score = 10
    elif 90 <= wpm < 120 or 160 < wpm <= 190:
        pace_score = 7
    elif 60 <= wpm < 90 or 190 < wpm <= 220:
        pace_score = 5
    else:
        pace_score = 3

    filler_ratio = filler_count / word_count
    if filler_ratio < 0.02:
        filler_score = 10
    elif filler_ratio < 0.05:
        filler_score = 7
    elif filler_ratio < 0.10:
        filler_score = 5
    else:
        filler_score = 3

    return round((pace_score + filler_score) / 2, 1)


SUMMARY_SYSTEM_PROMPT = """You are an expert interview coach writing a final summary after a full
mock interview. You are given every question, the candidate's transcript, and the scores for
each answer. Write an encouraging but honest overall summary. Respond with ONLY a JSON object —
no prose, no markdown fences — matching exactly this shape:

{
  "overall_impression": string,   // 2-3 sentences, encouraging but honest
  "top_strengths": string[],      // 2-3 specific strengths observed across the interview
  "top_improvements": string[],   // 2-3 specific, actionable things to work on
  "readiness": string             // one honest sentence on readiness for the real interview
}"""


def generate_interview_summary(question_answer_pairs: list[dict], resume_json: dict, jd_json: dict) -> dict:
    transcript_summary = "\n\n".join(
        f"Q: {qa['question']}\nA: {qa['transcript']}\nScores: {qa['scores']}"
        for qa in question_answer_pairs
    )
    user_prompt = (
        f"Job title: {jd_json.get('job_title', 'N/A')}\n\n"
        f"Full interview transcript and per-answer scores:\n{transcript_summary}"
    )
    return ask_json(system_prompt=SUMMARY_SYSTEM_PROMPT, user_prompt=user_prompt)
