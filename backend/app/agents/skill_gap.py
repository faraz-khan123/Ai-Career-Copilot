"""
Skill Gap Agent — turns the raw missing-skills lists from the Scoring Agent into
a ranked, actionable gap report (required skills first, since those block ATS/recruiter
matches; preferred skills next), then enriches each gap with a plain-language
explanation so the person actually understands what they're looking at — not just
a bare skill name and a color-coded badge.
"""
from app.services.llm import ask_json

ENRICH_SYSTEM_PROMPT = """You are a friendly career coach explaining a skill gap report to a
candidate. For each missing skill listed, write a short, plain-language explanation aimed at
someone who may not already know the term. Respond with ONLY a JSON object — no prose, no
markdown fences — matching exactly this shape:

{
  "explanations": [
    {
      "skill": string,          // must exactly match one of the skill names given
      "what_it_is": string,     // one plain sentence explaining what this skill/tool/concept IS
      "why_it_matters": string, // one sentence on why THIS specific job wants it
      "how_to_start": string    // one concrete, specific first step to start learning it
    }
  ]
}

Keep every sentence short and jargon-free — write for someone unfamiliar with the term, not an expert."""


def compute_skill_gap(match_result: dict, jd_json: dict) -> dict:
    missing_required = match_result.get("missing_required_skills", [])
    missing_preferred = match_result.get("missing_preferred_skills", [])

    ranked_gaps = (
        [{"skill": s, "priority": "high", "reason": "Listed as a required skill in the job description"} for s in missing_required]
        + [{"skill": s, "priority": "medium", "reason": "Listed as a preferred/nice-to-have skill"} for s in missing_preferred]
    )

    return {
        "total_gaps": len(ranked_gaps),
        "ranked_gaps": ranked_gaps,
        "keywords_to_add": list(dict.fromkeys(missing_required + missing_preferred)),  # dedup, preserve order
    }


def enrich_skill_gaps(skill_gap_result: dict, jd_json: dict, max_to_enrich: int = 8) -> dict:
    """
    Adds a plain-language explanation to each of the highest-priority ranked gaps
    (capped at max_to_enrich to keep the prompt/response fast and reliable — gaps
    beyond the cap still show up in the list, just without an explanation).
    """
    ranked_gaps = skill_gap_result.get("ranked_gaps", [])
    if not ranked_gaps:
        return skill_gap_result

    to_enrich = ranked_gaps[:max_to_enrich]
    skill_names = [g["skill"] for g in to_enrich]
    user_prompt = (
        f"Job title: {jd_json.get('job_title', 'this role')}\n"
        f"Missing skills to explain: {', '.join(skill_names)}"
    )
    parsed = ask_json(system_prompt=ENRICH_SYSTEM_PROMPT, user_prompt=user_prompt)
    explanations_by_skill = {e["skill"]: e for e in parsed.get("explanations", []) if "skill" in e}

    for gap in to_enrich:
        explanation = explanations_by_skill.get(gap["skill"])
        if explanation:
            gap["what_it_is"] = explanation.get("what_it_is")
            gap["why_it_matters"] = explanation.get("why_it_matters")
            gap["how_to_start"] = explanation.get("how_to_start")

    skill_gap_result["ranked_gaps"] = ranked_gaps
    return skill_gap_result
