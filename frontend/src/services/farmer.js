import { apiRequest, cacheGet, cacheSet } from "./api.js";

export async function fetchFarmers() {
  const res = await apiRequest("/api/farmers");
  cacheSet("farmers", res.farmers || []);
  return res.farmers || [];
}

export function getCachedFarmers() {
  return cacheGet("farmers");
}

export async function createFarmerProfile(payload) {
  return apiRequest("/api/farmers", { method: "POST", body: payload });
}

export async function updateFarmerProfile(id, payload) {
  return apiRequest(`/api/farmers/${encodeURIComponent(id)}`, { method: "PUT", body: payload });
}

export async function deleteFarmerProfile(id, passcode) {
  return apiRequest(`/api/farmers/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { "X-KM-Admin-Passcode": passcode || "" },
  });
}

export async function fetchFarmerAdvice(payload, farmerId = "demo-ramaiah") {
  const res = await apiRequest("/api/farmer/advice", { method: "POST", body: payload });
  cacheSet(`advice:${farmerId}`, res);
  return res;
}

export function getCachedFarmerAdvice(farmerId = "demo-ramaiah") {
  return cacheGet(`advice:${farmerId}`);
}

export async function askFarmerAssistant(payload) {
  return apiRequest("/api/farmer/ask", { method: "POST", body: payload });
}

export async function submitFeedback(payload) {
  return apiRequest("/api/feedback", { method: "POST", body: payload });
}

export async function fetchFeedbackList() {
  return apiRequest("/api/feedback");
}

export async function fetchHistory(farmerId = null) {
  const qs = farmerId ? `?farmer_id=${encodeURIComponent(farmerId)}` : "";
  return apiRequest(`/api/history${qs}`);
}
