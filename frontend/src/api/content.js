import api from "./client";

export async function generateRoadmap(reportId) {
  const { data } = await api.post("/content/roadmap", { report_id: reportId });
  return data.roadmap;
}

export async function generateResumeSuggestions(reportId) {
  const { data } = await api.post("/content/resume-suggestions", { report_id: reportId });
  return data.resume_suggestions;
}

export async function generateCoverLetter(reportId) {
  const { data } = await api.post("/content/cover-letter", { report_id: reportId });
  return data.cover_letter;
}

export async function generateProjectRecommendations(reportId) {
  const { data } = await api.post("/content/project-recommendations", { report_id: reportId });
  return data.project_recommendations;
}

export async function generateSkillGapExplanations(reportId) {
  const { data } = await api.post("/content/skill-gap-explanations", { report_id: reportId });
  return data.skill_gap;
}
