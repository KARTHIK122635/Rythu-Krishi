import { formatDateTime } from "./format.js";

/**
 * Derive honest data-provenance badges and safety notes in Telugu & English.
 * Never obscures simulated, stale, missing, or unvalidated data.
 */
export function describeProvenance(adviceRes, lang = "te", isCached = false, cachedAt = null) {
  const p = (adviceRes && adviceRes.provenance) || {};
  const sensorSrc = p.sensor_source || (p.is_demo ? "simulated" : "simulated");
  const wxSrc = p.weather_source || "simulated";
  const isDemo = Boolean(p.is_demo || sensorSrc === "simulated" || wxSrc === "simulated");

  const badges = [];
  if (isDemo) {
    badges.push({
      tone: "warn",
      text: lang === "te" ? "DEMO · నమూనా డేటా" : "DEMO · Simulated Data",
    });
  } else {
    badges.push({
      tone: "good",
      text: lang === "te" ? "లైవ్ సెన్సార్" : "Live Sensor",
    });
  }

  if (sensorSrc === "missing") {
    badges.push({ tone: "bad", text: lang === "te" ? "సెన్సార్ లేదు" : "No Sensor Data" });
  } else if (sensorSrc === "stale" || p.sensor_stale) {
    badges.push({ tone: "warn", text: lang === "te" ? "పాత రీడింగ్" : "Stale Reading" });
  }

  if (wxSrc === "live") {
    badges.push({ tone: "info", text: `${p.weather_provider || "Live"}` });
  } else if (wxSrc === "imd") {
    badges.push({ tone: "info", text: lang === "te" ? "IMD బులెటిన్" : "IMD Manual" });
  } else {
    badges.push({ tone: "neutral", text: lang === "te" ? "నమూనా వాతావరణం" : "Simulated Weather" });
  }

  if (isCached) {
    badges.push({
      tone: "warn",
      text: lang === "te"
        ? `ఆఫ్‌లైన్ కాపీ (${formatDateTime(cachedAt, lang)})`
        : `Cached (${formatDateTime(cachedAt, lang)})`,
    });
  }

  const safetyNote = lang === "te"
    ? "గమనిక: ఇది ప్రయోగాత్మక సలహా మాత్రమే. పంట మోతాదులను ఉపయోగించే ముందు KVK / వ్యవసాయ నిపుణుల సలహా తీసుకోండి. ఈ యాప్ పంపును స్వయంచాలకంగా ఆన్ చేయదు."
    : "Safety notice: Crop and nutrient parameters are illustrative prototype values and require local agronomist / KVK review. This app never controls physical pumps.";

  return { isDemo, sensorSrc, wxSrc, badges, safetyNote };
}
