"""
Roadmap Agent — turns the skill gap into a concrete, time-boxed learning plan.
Uses the LLM (rather than a fixed template) so the plan is tailored to which
specific skills are missing and how the person's existing background fits.
"""
from app.services.llm import ask_json

SYSTEM_PROMPT = """You are a career coach creating a personalized learning roadmap.
Given a candidate's resume summary and the skills they're missing for a target job,
produce a realistic 30/60/90-day plan. Respond with ONLY a JSON object — no prose,
no markdown fences — matching exactly this shape:

{
  "headline": string,          // one encouraging sentence summarizing the plan
  "phase_30_days": {
    "focus": string,           // what this phase is about, in plain language
    "tasks": string[]          // 3-5 concrete, specific tasks (not vague advice)
  },
  "phase_60_days": {
    "focus": string,
    "tasks": string[]
  },
  "phase_90_days": {
    "focus": string,
    "tasks": string[]
  }
}

Keep tasks specific and actionable (e.g. "Build a REST API with FastAPI and deploy it on Render"
not "Learn backend development"). Order phases so foundational gaps come first."""


def generate_roadmap(resume_json: dict, jd_json: dict, skill_gap_result: dict) -> dict:
    missing_skills = skill_gap_result.get("keywords_to_add", [])
    user_prompt = (
        f"Candidate background: {resume_json.get('summary', '')}\n"
        f"Candidate's current skills: {', '.join(resume_json.get('skills', []))}\n"
        f"Target job: {jd_json.get('job_title', 'the target role')}\n"
        f"Missing skills to close the gap for this job: {', '.join(missing_skills) or 'none — resume already covers the required skills'}"
    )
    return ask_json(system_prompt=SYSTEM_PROMPT, user_prompt=user_prompt)
