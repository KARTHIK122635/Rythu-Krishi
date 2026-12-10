import { STRINGS, pickText } from "../context/LanguageContext.js";
import { esc, formatDateTime } from "../utils/format.js";
import { illustrationForCode } from "../utils/illustrations.js";
import { describeProvenance } from "../utils/provenance.js";
import { errorBannerHtml } from "../components/common/StatusBadge.js";
import { renderActionButtons } from "../components/farmer/ActionButtons.js";
import { renderFarmerDashboardCards } from "../components/farmer/FarmerCards.js";
import { renderVoiceAssistant } from "../components/farmer/VoiceAssistant.js";

function statusMeta(level, lang) {
  const isTe = lang === "te";
  if (level === "good") return { cls: "good", label: pickText(STRINGS.statusGood, lang), dot: "🟢" };
  if (level === "attention") return { cls: "attention", label: pickText(STRINGS.statusAttention, lang), dot: "🟡" };
  if (level === "urgent") return { cls: "urgent", label: pickText(STRINGS.statusUrgent, lang), dot: "🔴" };
  return { cls: "unavailable", label: isTe ? "సెన్సార్ తనిఖీ అవసరం" : "Sensor check needed", dot: "⚠️" };
}

export function renderFarmerHome({
  lang,
  farmer,
  crops,
  adviceRes,
  loading,
  apiError,
  isCached,
  cachedAt,
  voiceState,
  feedbackStatus,
}) {
  const isTe = lang === "te";
  const banners = [];

  if (apiError) {
    banners.push(errorBannerHtml({
      message: isTe
        ? `సర్వర్‌తో కనెక్ట్ కాలేదు (${apiError}). ${isCached ? "పాత కాపీ చూపిస్తున్నాము." : "దయచేసి మళ్ళీ ప్రయత్నించండి."}`
        : `Could not reach server (${apiError}). ${isCached ? "Showing cached data below." : "Please retry."}`,
      lang,
      tone: "warn",
    }));
  }

  if (isCached && cachedAt) {
    banners.push(`
      <div class="km-banner warn" role="status">
        <span>${isTe
          ? `ఆఫ్‌లైన్ / సేవ్ చేసిన సమాచారం — చివరి సమయం: ${formatDateTime(cachedAt, lang)}. ఇది తాజా రీడింగ్ కాదు.`
          : `Cached offline advice from ${formatDateTime(cachedAt, lang)}. This may not reflect current field conditions.`}</span>
      </div>
    `);
  }

  if (loading && !adviceRes) {
    return `${banners.join("")}
      <section class="f-hero">
        <div class="f-hero-title te">${isTe ? "మీ పొలం సమాచారం లోడ్ అవుతోంది..." : "Loading your field advice..."}</div>
      </section>
    `;
  }

  const adv = (adviceRes && adviceRes.advice) || {};
  const dec = (adviceRes && adviceRes.decision) || {};
  const prov = (adviceRes && adviceRes.provenance) || {};
  const summary = (adviceRes && adviceRes.farmer_summary) || {};
  const code = adv.code || dec.primary || "no_data";
  const st = statusMeta(summary.status_level || "unavailable", lang);
  const msgObj = isTe ? (adv.te || {}) : (adv.en || {});
  const provMeta = describeProvenance(adviceRes, lang, isCached, cachedAt);
  const updatedAt = prov.sensor_updated_at || cachedAt || new Date().toISOString();
  const canAct = code !== "no_data" && prov.sensor_source !== "missing" && prov.sensor_source !== "stale";

  return `
    ${banners.join("")}

    <p class="f-section-title te">${pickText(STRINGS.fieldStatusHeading, lang)}</p>

    <section class="f-hero status-${st.cls}" aria-label="${pickText(STRINGS.fieldStatusHeading, lang)}">
      <div class="f-status-strip">
        <span class="f-status-pill ${st.cls}">
          <span aria-hidden="true">${st.dot}</span>
          <span>${esc(st.label)}</span>
        </span>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${provMeta.badges.map(b => `<span class="km-badge ${b.tone}">${esc(b.text)}</span>`).join("")}
        </div>
      </div>

      <div class="f-hero-body">
        <div class="f-hero-illus">${illustrationForCode(code)}</div>
        <div>
          <h2 class="f-hero-title te">${esc(msgObj.title || (isTe ? "సలహా సిద్ధం" : "Field advice"))}</h2>
          <p class="f-hero-action te">${esc(msgObj.text || "")}</p>
          <p class="f-hero-why te"><strong>${pickText(STRINGS.whyLabel, lang)}:</strong> ${esc(msgObj.why || "")}</p>
        </div>
      </div>

      ${renderActionButtons({ lang, code, lastActionState: feedbackStatus, canAct })}

      <div class="f-meta-row">
        <span>🕒 ${pickText(STRINGS.lastUpdated, lang)}: <strong>${esc(formatDateTime(updatedAt, lang))}</strong></span>
        <button type="button" class="btn" id="f-refresh-btn" style="margin-left:auto;min-height:40px">
          🔄 ${isTe ? "తాజా చేయి" : "Refresh"}
        </button>
      </div>
    </section>

    ${renderVoiceAssistant({ lang, voiceState })}

    ${renderFarmerDashboardCards({ farmer, crops, adviceRes, lang })}
  `;
}
