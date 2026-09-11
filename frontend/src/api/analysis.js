import api from "./client";

export async function uploadResume(file) {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post("/resumes/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function listResumes() {
  const { data } = await api.get("/resumes");
  return data;
}

export async function createJobDescription(rawText) {
  const { data } = await api.post("/job-descriptions", { raw_text: rawText });
  return data;
}

export async function listJobDescriptions() {
  const { data } = await api.get("/job-descriptions");
  return data;
}

export async function runAnalysis(resumeId, jdId) {
  const { data } = await api.post("/analysis/run", { resume_id: resumeId, jd_id: jdId });
  return data;
}

export async function getReport(reportId) {
  const { data } = await api.get(`/analysis/${reportId}`);
  return data;
}

export async function listReports() {
  const { data } = await api.get("/analysis");
  return data;
}
