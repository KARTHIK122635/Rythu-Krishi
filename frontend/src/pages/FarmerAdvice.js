import { esc, formatDateTime } from "../utils/format.js";
import { describeProvenance } from "../utils/provenance.js";
import { renderActionButtons } from "../components/farmer/ActionButtons.js";
import { renderVoiceAssistant } from "../components/farmer/VoiceAssistant.js";

export function renderFarmerAdvice({ lang, adviceRes, isCached, cachedAt, voiceState, feedbackStatus }) {
  const isTe = lang === "te";
  const adv = (adviceRes && adviceRes.advice) || {};
  const prov = (adviceRes && adviceRes.provenance) || {};
  const msgs = adv.messages || [];
  const sms = adv.sms && adv.sms[lang];
  const provMeta = describeProvenance(adviceRes, lang, isCached, cachedAt);
  const canAct = adv.code !== "no_data" && prov.sensor_source !== "missing" && prov.sensor_source !== "stale";

  const domainLabels = {
    water: isTe ? "💧 నీటి సలహా" : "💧 Water Advice",
    nutrient: isTe ? "🌿 ఎరువు సలహా" : "🌿 Fertiliser Advice",
    device: isTe ? "📡 సెన్సార్ గమనిక" : "📡 Sensor Alert",
  };

  return `
    <section class="f-card">
      <div class="f-card-head">
        <h3>${isTe ? "ఈరోజు పూర్తి సలహాలు" : "Detailed Field Advice"}</h3>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${provMeta.badges.map(b => `<span class="km-badge ${b.tone}">${esc(b.text)}</span>`).join("")}
        </div>
      </div>
      <p class="f-card-copy">
        ${isTe ? "చివరి అప్‌డేట్:" : "Last updated:"} ${esc(formatDateTime(prov.sensor_updated_at || cachedAt, lang))}
      </p>

      ${msgs.length ? msgs.map((m, idx) => {
        const textObj = isTe ? m.te : m.en;
        return `
          <div style="border:1px solid var(--line);border-radius:14px;padding:14px;display:grid;gap:8px;background:#FAFBF8">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
              <strong style="color:var(--primary)">${esc(domainLabels[m.domain] || m.domain)}</strong>
              <button type="button" class="btn" data-speak-msg="${idx}" style="min-height:40px">
                🔊 ${isTe ? "వినండి" : "Listen"}
              </button>
            </div>
            <div style="font-size:18px;font-weight:700" class="te">${esc(textObj.text)}</div>
            <p class="f-card-copy te"><strong>${isTe ? "కారణం" : "Why"}:</strong> ${esc(textObj.why)}</p>
            ${m.reference ? `<div class="km-badge info" style="white-space:normal">${esc(isTe ? m.reference.te : m.reference.en)}</div>` : ""}
          </div>
        `;
      }).join("") : `
        <div class="f-safety-box">
          ${esc(isTe ? (adv.te && adv.te.text) || "సలహా అందుబాటులో లేదు." : (adv.en && adv.en.text) || "Advice unavailable.")}
        </div>
      `}

      ${renderActionButtons({ lang, code: adv.code || "no_data", lastActionState: feedbackStatus, canAct })}
    </section>

    ${sms ? `
      <section class="f-card">
        <div class="f-card-head">
          <h3>📱 ${isTe ? "సాధారణ ఫోన్ SMS సందేశం" : "Basic Phone SMS Format"}</h3>
          <span class="km-badge neutral">${sms.segments} SMS (${sms.chars} chars)</span>
        </div>
        <div class="sms-preview te">${esc(sms.text)}</div>
      </section>
    ` : ""}

    ${renderVoiceAssistant({ lang, voiceState })}

    <div class="f-safety-box">${esc(provMeta.safetyNote)}</div>
  `;
}
