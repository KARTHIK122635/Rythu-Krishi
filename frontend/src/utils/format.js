export function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
  }[c]));
}

export function fmt(n) {
  return Math.round(Number(n) || 0).toLocaleString("en-IN");
}

export function fmtL(n) {
  const num = Number(n) || 0;
  return num >= 100000
    ? (num / 100000).toFixed(num >= 1e6 ? 1 : 2).replace(/\.?0+$/, "") + " lakh"
    : fmt(num);
}

export function pad2(n) {
  return String(n).padStart(2, "0");
}

export function isoLocal(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:00`;
}

export function formatTimeShort(isoOrDate, lang = "en") {
  if (!isoOrDate) return lang === "te" ? "తెలియదు" : "Unknown";
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleTimeString(lang === "te" ? "te-IN" : "en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(isoOrDate, lang = "en") {
  if (!isoOrDate) return lang === "te" ? "సమాచారం లేదు" : "Unavailable";
  const d = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return String(isoOrDate);
  return d.toLocaleString(lang === "te" ? "te-IN" : "en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const STAGE_LABELS = {
  initial: { en: "Establishment", te: "ప్రారంభ దశ" },
  development: { en: "Vegetative", te: "పెరుగుదల దశ" },
  mid: { en: "Flowering / Panicle", te: "పూత / కంకి దశ" },
  late: { en: "Maturity", te: "పక్వ దశ" },
};

export const IRRIGATION_METHODS = [
  { id: "flood", en: "Flood / Furrow", te: "పారకం / కాలువ నీరు", icon: "🌊" },
  { id: "drip", en: "Drip", te: "బిందు సేద్యం (డ్రిప్)", icon: "💧" },
  { id: "sprinkler", en: "Sprinkler", te: "తుంపర సేద్యం (స్ప్రింక్లర్)", icon: "🚿" },
  { id: "canal", en: "Canal / Tank", te: "చెరువు / కాలువ", icon: "🏞️" },
];

export const CROP_ICONS = {
  paddy: "🌾",
  groundnut: "🥜",
  tomato: "🍅",
  maize: "🌽",
};
