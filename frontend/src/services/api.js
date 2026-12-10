const CACHE_PREFIX = "km-cache:";

export function cacheGet(key) {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

export function cacheSet(key, data) {
  try {
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify({
      savedAt: new Date().toISOString(),
      data,
    }));
  } catch (e) {}
}

export async function apiRequest(path, options = {}) {
  const { method = "GET", body = null, headers = {}, timeoutMs = 10000 } = options;
  const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
  try {
    const res = await fetch(path, {
      method,
      headers: {
        ...(body !== null ? { "Content-Type": "application/json" } : {}),
        ...headers,
      },
      body: body !== null ? JSON.stringify(body) : undefined,
      signal: ctrl ? ctrl.signal : undefined,
    });
    const text = await res.text();
    let payload = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch (e) {
      payload = { detail: text };
    }
    if (!res.ok) {
      const msg = (payload && (payload.detail || payload.message)) || res.statusText || `HTTP ${res.status}`;
      const err = new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
      err.status = res.status;
      throw err;
    }
    return payload;
  } catch (err) {
    if (err && err.name === "AbortError") {
      throw new Error("Request timed out");
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const getCrops = () => apiRequest("/api/crops");
export const getScenarios = () => apiRequest("/api/scenarios");
export const getHealth = () => apiRequest("/api/health");
export const postAdvice = payload => apiRequest("/api/advice", { method: "POST", body: payload });
export const getImpact = (acres = 1, seasons = 1) => apiRequest(`/api/impact?acres=${acres}&seasons=${seasons}`);
export const getNodes = () => apiRequest("/api/nodes");
export const getNodeLatest = (node, limit = 10) => apiRequest(`/api/nodes/${encodeURIComponent(node)}/latest?limit=${limit}`);
export const getSystemStatus = () => apiRequest("/api/system/status");
export const getAdminLogs = () => apiRequest("/api/admin/logs");
export const getAdminConfig = () => apiRequest("/api/admin/config");
export const verifyAdminPasscode = passcode => apiRequest("/api/admin/verify", { method: "POST", body: { passcode } });
export const updateAdminConfig = (patch, passcode) => apiRequest("/api/admin/config", {
  method: "POST",
  body: patch,
  headers: { "X-KM-Admin-Passcode": passcode || "" },
});
export const postIngestSample = (packet, token = "") => apiRequest("/api/ingest", {
  method: "POST",
  body: packet,
  headers: token ? { "X-KM-Token": token } : {},
});
