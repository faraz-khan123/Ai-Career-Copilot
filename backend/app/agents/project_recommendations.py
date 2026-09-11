"""
Project Recommendations Agent — suggests concrete build-projects that would
close the candidate's specific skill gaps for this job, so the roadmap has
something tangible to point to (not just "learn Docker").
"""
from app.services.llm import ask_json

SYSTEM_PROMPT = """You are a technical mentor suggesting portfolio projects. Given a
candidate's current skills and the skills they're missing for a target job, suggest
projects they could build to close that gap and demonstrate it on a resume/portfolio.
Respond with ONLY a JSON object — no prose, no markdown fences — matching exactly this shape:

{
  "projects": [
    {
      "title": string,
      "description": string,          // 1-2 sentences on what to build
      "skills_practiced": string[],   // which of the missing skills this covers
      "difficulty": "beginner" | "intermediate" | "advanced"
    }
  ]
}

Suggest 3-5 projects. Make them specific and portfolio-worthy (not tutorials to follow,
but real things they could show a recruiter), and prioritize ones that cover the most
missing skills at once."""


def generate_project_recommendations(resume_json: dict, jd_json: dict, skill_gap_result: dict) -> dict:
    missing_skills = skill_gap_result.get("keywords_to_add", [])
    user_prompt = (
        f"Candidate's current skills: {', '.join(resume_json.get('skills', []))}\n"
        f"Target job: {jd_json.get('job_title', 'the target role')}\n"
        f"Missing skills to practice: {', '.join(missing_skills) or 'none — suggest projects that deepen their existing strongest skills'}"
    )
    return ask_json(system_prompt=SYSTEM_PROMPT, user_prompt=user_prompt)
