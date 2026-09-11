"""
Resume Parser Agent — turns raw resume text into structured JSON so the rest
of the pipeline (scoring, skill-gap, roadmap, interview coach) can reason over
clean fields instead of unstructured text.
"""
from app.services.llm import ask_json

SYSTEM_PROMPT = """You are a precise resume-parsing engine. Extract structured information
from the resume text the user provides. Respond with ONLY a JSON object — no prose, no
markdown fences — matching exactly this shape:

{
  "full_name": string | null,
  "summary": string,
  "skills": string[],            // flat list of technical + soft skills, normalized (e.g. "React.js" not "react js")
  "experience": [
    {"title": string, "company": string, "duration": string, "highlights": string[]}
  ],
  "education": [
    {"degree": string, "institution": string, "year": string}
  ],
  "projects": [
    {"name": string, "description": string, "technologies": string[]}
  ],
  "total_experience_years": number
}

If a field is not present in the resume, use an empty array/string or null — never omit a key."""


def parse_resume(resume_text: str) -> dict:
    return ask_json(system_prompt=SYSTEM_PROMPT, user_prompt=resume_text)
