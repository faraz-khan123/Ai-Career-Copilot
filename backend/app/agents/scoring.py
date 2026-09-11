"""
Scoring Agent — computes two scores:
  - ATS compatibility score: how well-formatted/parseable the resume itself is
    (independent of any job). Deterministic rule-based checks, same as real ATS systems use.
  - Job match score: how well the resume's extracted skills/experience overlap
    with what the target job description asks for.

Both are deterministic (no LLM call) so they're fast, free, and consistent —
they only depend on the structured JSON already produced by the parser agents.
"""
import re


def _normalize(term: str) -> str:
    return re.sub(r"[^a-z0-9+.# ]", "", term.lower()).strip()


def compute_ats_score(resume_text: str, resume_json: dict) -> dict:
    """Returns {"score": 0-100, "breakdown": {...}, "issues": [...]}"""
    issues = []
    points = 0
    max_points = 0

    # 1. Has a clear skills section with a reasonable number of skills (20 pts)
    max_points += 20
    skills = resume_json.get("skills") or []
    if len(skills) >= 5:
        points += 20
    elif len(skills) > 0:
        points += 10
        issues.append("Your skills section is thin — list more relevant technical skills.")
    else:
        issues.append("No skills section detected. ATS systems weight this heavily — add one.")

    # 2. Has quantifiable experience entries (25 pts)
    max_points += 25
    experience = resume_json.get("experience") or []
    if len(experience) >= 2:
        points += 25
    elif len(experience) == 1:
        points += 15
        issues.append("Only one work experience entry found — add internships/projects if early-career.")
    else:
        issues.append("No work experience detected.")

    # 3. Bullet points have action-driven, quantified highlights (20 pts)
    max_points += 20
    highlight_count = sum(len(e.get("highlights") or []) for e in experience)
    has_numbers = any(
        re.search(r"\d", h) for e in experience for h in (e.get("highlights") or [])
    )
    if highlight_count >= 4 and has_numbers:
        points += 20
    elif highlight_count >= 2:
        points += 10
        issues.append("Add measurable impact (%, $, time saved, users, etc.) to your bullet points.")
    else:
        issues.append("Experience bullet points are missing or too sparse.")

    # 4. Reasonable length — not too short, not a wall of text (15 pts)
    max_points += 15
    word_count = len(resume_text.split())
    if 250 <= word_count <= 900:
        points += 15
    elif word_count < 250:
        points += 5
        issues.append("Resume looks too short for an ATS to extract enough signal — expand it.")
    else:
        points += 8
        issues.append("Resume is quite long — ATS systems and recruiters favor 1-2 pages of dense content.")

    # 5. Education present (10 pts)
    max_points += 10
    if resume_json.get("education"):
        points += 10
    else:
        issues.append("No education section detected.")

    # 6. Contact-adjacent signal: has a name parsed (10 pts) — proxy for header formatting being ATS-readable
    max_points += 10
    if resume_json.get("full_name"):
        points += 10
    else:
        issues.append("Could not reliably detect your name at the top — check your header formatting isn't in a table/image, which breaks ATS parsing.")

    score = round((points / max_points) * 100) if max_points else 0
    return {"score": score, "issues": issues}


def compute_match_score(resume_json: dict, jd_json: dict) -> dict:
    """Returns {"score": 0-100, "matched_skills": [...], "missing_required": [...], "missing_preferred": [...]}"""
    resume_skills = {_normalize(s) for s in (resume_json.get("skills") or [])}
    required = list({_normalize(s) for s in (jd_json.get("required_skills") or [])})
    preferred = list({_normalize(s) for s in (jd_json.get("preferred_skills") or [])})

    matched_required = [s for s in required if s in resume_skills]
    missing_required = [s for s in required if s not in resume_skills]
    matched_preferred = [s for s in preferred if s in resume_skills]
    missing_preferred = [s for s in preferred if s not in resume_skills]

    # Weight required skills much more heavily than preferred ones.
    req_score = (len(matched_required) / len(required) * 75) if required else 75
    pref_score = (len(matched_preferred) / len(preferred) * 25) if preferred else 25
    score = round(req_score + pref_score)

    return {
        "score": min(score, 100),
        "matched_required_skills": matched_required,
        "missing_required_skills": missing_required,
        "matched_preferred_skills": matched_preferred,
        "missing_preferred_skills": missing_preferred,
    }
