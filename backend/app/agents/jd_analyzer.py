"""
Job Description Analyzer Agent — extracts required skills, qualifications, and
keywords from a target job posting so we can compare it against the resume.
"""
from app.services.llm import ask_json

SYSTEM_PROMPT = """You are a precise job-description-parsing engine. Extract structured
information from the job description text the user provides. Respond with ONLY a JSON
object — no prose, no markdown fences — matching exactly this shape:

{
  "job_title": string | null,
  "required_skills": string[],     // must-have skills/technologies, normalized (e.g. "React.js" not "react js")
  "preferred_skills": string[],    // nice-to-have skills mentioned
  "qualifications": string[],      // degrees, years of experience, certifications required
  "responsibilities": string[],    // key day-to-day responsibilities
  "keywords": string[]             // important ATS keywords (tools, methodologies, domain terms) — include everything from required_skills and preferred_skills too
}

If a field is not present in the JD, use an empty array — never omit a key."""


def parse_job_description(jd_text: str) -> dict:
    return ask_json(system_prompt=SYSTEM_PROMPT, user_prompt=jd_text)
