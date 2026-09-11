"""
Cover Letter Agent — generates a tailored cover letter grounded in the candidate's
actual resume and the specific job, not a generic template.
"""
from app.services.llm import ask_json

SYSTEM_PROMPT = """You are an expert career writer. Write a compelling, personalized cover
letter for this candidate applying to this specific job. Respond with ONLY a JSON object —
no prose, no markdown fences — matching exactly this shape:

{
  "cover_letter": string   // the full cover letter text, 3-4 short paragraphs, professional
                            // but warm tone, ready to send. Use \\n\\n between paragraphs.
                            // Do NOT use a placeholder like [Company Name] if the job title
                            // is known — refer to "this role" naturally instead.
}

Ground every claim in the candidate's actual resume — never invent experience they don't have.
Reference 2-3 specific, real things from their background that map to this job's requirements."""


def generate_cover_letter(resume_json: dict, jd_json: dict) -> dict:
    user_prompt = (
        f"Candidate name: {resume_json.get('full_name', 'The candidate')}\n"
        f"Candidate summary: {resume_json.get('summary', '')}\n"
        f"Candidate skills: {', '.join(resume_json.get('skills', []))}\n"
        f"Candidate experience: {resume_json.get('experience', [])}\n"
        f"Candidate projects: {resume_json.get('projects', [])}\n\n"
        f"Target job title: {jd_json.get('job_title', 'N/A')}\n"
        f"Job responsibilities: {', '.join(jd_json.get('responsibilities', []))}\n"
        f"Required skills: {', '.join(jd_json.get('required_skills', []))}"
    )
    return ask_json(system_prompt=SYSTEM_PROMPT, user_prompt=user_prompt)
