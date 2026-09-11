"""
Multi-Agent orchestration using LangGraph. Each node below is one specialized
agent; the graph wires them together into a single pipeline so the API layer
just calls run_analysis_pipeline(...) once instead of calling each agent by hand.

Flow:  parse_resume ─┐
                      ├─> score ─> skill_gap ─> END
       parse_jd     ─┘
"""
from typing import TypedDict, Optional
from langgraph.graph import StateGraph, END

from app.agents.resume_parser import parse_resume
from app.agents.jd_analyzer import parse_job_description
from app.agents.scoring import compute_ats_score, compute_match_score
from app.agents.skill_gap import compute_skill_gap


class AnalysisState(TypedDict, total=False):
    resume_text: str
    jd_text: str
    resume_json: Optional[dict]
    jd_json: Optional[dict]
    ats_result: Optional[dict]
    match_result: Optional[dict]
    skill_gap_result: Optional[dict]


def node_parse_resume(state: AnalysisState) -> AnalysisState:
    return {"resume_json": parse_resume(state["resume_text"])}


def node_parse_jd(state: AnalysisState) -> AnalysisState:
    return {"jd_json": parse_job_description(state["jd_text"])}


def node_score(state: AnalysisState) -> AnalysisState:
    ats_result = compute_ats_score(state["resume_text"], state["resume_json"])
    match_result = compute_match_score(state["resume_json"], state["jd_json"])
    return {"ats_result": ats_result, "match_result": match_result}


def node_skill_gap(state: AnalysisState) -> AnalysisState:
    skill_gap_result = compute_skill_gap(state["match_result"], state["jd_json"])
    return {"skill_gap_result": skill_gap_result}


def build_analysis_graph():
    graph = StateGraph(AnalysisState)

    graph.add_node("parse_resume", node_parse_resume)
    graph.add_node("parse_jd", node_parse_jd)
    graph.add_node("score", node_score)
    graph.add_node("skill_gap", node_skill_gap)

    graph.set_entry_point("parse_resume")
    graph.add_edge("parse_resume", "parse_jd")
    graph.add_edge("parse_jd", "score")
    graph.add_edge("score", "skill_gap")
    graph.add_edge("skill_gap", END)

    return graph.compile()


_compiled_graph = None


def run_analysis_pipeline(resume_text: str, jd_text: str) -> AnalysisState:
    global _compiled_graph
    if _compiled_graph is None:
        _compiled_graph = build_analysis_graph()

    initial_state: AnalysisState = {"resume_text": resume_text, "jd_text": jd_text}
    return _compiled_graph.invoke(initial_state)
