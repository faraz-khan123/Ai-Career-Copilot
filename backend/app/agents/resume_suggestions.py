"""
Resume Suggestions Agent — concrete, specific edits to strengthen the resume
for the target job, grounded in what's actually missing/weak.
"""
from app.services.llm import ask_json

SYSTEM_PROMPT = """You are an expert resume reviewer. Given a candidate's parsed resume
and a target job description, produce specific, actionable improvement suggestions.
Respond with ONLY a JSON object — no prose, no markdown fences — matching exactly this shape:

{
  "overall_impression": string,   // one or two encouraging but honest sentences
  "suggestions": [
    {
      "section": string,          // e.g. "Skills", "Experience — Backend Engineer at Acme", "Summary"
      "issue": string,            // what's weak or missing, specifically
      "suggestion": string        // the concrete fix — ideally with example wording
    }
  ]
}

Give 4-8 suggestions. Prioritize the highest-impact changes first (missing keywords for
this specific job, unquantified achievements, weak summary) over minor stylistic notes."""


def generate_resume_suggestions(resume_json: dict, jd_json: dict) -> dict:
    user_prompt = (
        f"Resume (structured): {resume_json}\n\n"
        f"Target job title: {jd_json.get('job_title', 'N/A')}\n"
        f"Required skills for this job: {', '.join(jd_json.get('required_skills', []))}\n"
        f"Responsibilities: {', '.join(jd_json.get('responsibilities', []))}"
    )
    return ask_json(system_prompt=SYSTEM_PROMPT, user_prompt=user_prompt)
