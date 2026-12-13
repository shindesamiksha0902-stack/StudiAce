// Optional REACT_APP_API_URL for split deployments; defaults to relative /api
const BASE_URL = (process.env.REACT_APP_API_URL || "").replace(/\/$/, "");

// Simple helper that sends a POST request to the Express backend
async function post(path, body) {
  const res = await fetch(BASE_URL + "/api" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || "Something went wrong with the server.");
  }

  return data;
}

// Single exported API object used by all pages
export const API = {
  chat: (payload) => post("/ai/chat", payload),
  examStrategy: (payload) => post("/ai/exam-strategy", payload),
  generateQP: (payload) => post("/ai/generate-qp", payload),
  checkAnswers: (payload) => post("/ai/check-answers", payload),
  analyzeGaps: (payload) => post("/ai/analyze-gaps", payload),
  burnoutTips: (payload) => post("/ai/burnout-tips", payload),
};
