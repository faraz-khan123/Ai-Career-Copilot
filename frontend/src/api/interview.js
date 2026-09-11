import api from "./client";

export async function startInterview(resumeId, jdId, numQuestions = 5) {
  const { data } = await api.post("/interview/start", {
    resume_id: resumeId,
    jd_id: jdId,
    num_questions: numQuestions,
  });
  return data; // { session_id, questions }
}

export async function submitInterviewAnswer(sessionId, questionIndex, transcript, metrics) {
  const { data } = await api.post("/interview/answer", {
    session_id: sessionId,
    question_index: questionIndex,
    transcript,
    metrics,
  });
  return data;
}

export async function completeInterview(sessionId) {
  const { data } = await api.post("/interview/complete", { session_id: sessionId });
  return data;
}

export async function listInterviews() {
  const { data } = await api.get("/interview");
  return data;
}
