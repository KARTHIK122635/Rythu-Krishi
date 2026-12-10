import { esc, formatDateTime } from "../utils/format.js";

const RESP_LABELS = {
  done: { te: "చేశాను (రైతు నివేదిక)", en: "Done (self-reported)", tone: "good" },
  later: { te: "తర్వాత చేస్తాను", en: "Later (self-reported)", tone: "warn" },
  skip: { te: "వద్దు / వదిలేశారు", en: "Skipped (self-reported)", tone: "neutral" },
  help: { te: "సహాయం అడిగారు", en: "Help requested", tone: "info" },
};

export function renderFarmerHistory({ lang, historyData, cachedAdvice, cachedAt }) {
  const isTe = lang === "te";
  const recs = (historyData && historyData.recommendations) || [];
  const fbs = (historyData && historyData.feedback) || [];

  return `
    <section class="f-card">
      <div class="f-card-head">
        <h3>🕒 ${isTe ? "నా సలహాల & చర్యల చరిత్ర" : "Advice & Feedback History"}</h3>
      </div>
      <div class="f-safety-box">
        ${isTe
          ? "గమనిక: 'చేశాను' బటన్ రైతు స్వయం నివేదిక మాత్రమే — పొలంలో నిజంగా అమలు జరిగిందని ధృవీకరించిన రుజువు కాదు."
          : "Honesty note: Feedback entries record self-reported farmer taps only and are never treated as verified agricultural outcomes."}
      </div>
    </section>

    ${cachedAdvice ? `
      <section class="f-card">
        <div class="f-card-head">
          <h3>💾 ${isTe ? "చివరిగా సేవ్ చేసిన సలహా (ఆఫ్‌లైన్ కాపీ)" : "Last Cached Recommendation"}</h3>
          <span class="km-badge warn">${esc(formatDateTime(cachedAt, lang))}</span>
        </div>
        <div class="f-card-val" style="font-size:18px" class="te">
          ${esc(isTe ? cachedAdvice.advice.te.title : cachedAdvice.advice.en.title)}
        </div>
        <p class="f-card-copy te">${esc(isTe ? cachedAdvice.advice.te.text : cachedAdvice.advice.en.text)}</p>
      </section>
    ` : ""}

    <section class="f-card">
      <div class="f-card-head">
        <h3>${isTe ? "నమోదైన రైతు స్పందనలు" : "Logged Farmer Responses"}</h3>
        <span class="km-badge neutral">${fbs.length}</span>
      </div>
      ${fbs.length ? fbs.slice(0, 20).map(item => {
        const meta = RESP_LABELS[item.response] || RESP_LABELS.done;
        return `
          <div class="f-history-item">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
              <span class="km-badge ${meta.tone}">${esc(isTe ? meta.te : meta.en)}</span>
              <span style="font-size:12.5px;color:var(--muted)">${esc(formatDateTime(item.ts, lang))}</span>
            </div>
            <div style="font-weight:600">${esc(item.action_title || item.advice_code)}</div>
            <div style="font-size:12.5px;color:var(--muted)">
              ${item.is_demo ? "DEMO · " : ""}${esc(item.scenario_id || item.field_name || "field")}
            </div>
          </div>
        `;
      }).join("") : `
        <p class="f-card-copy">${isTe ? "ఇంకా స్పందనలు నమోదు కాలేదు." : "No feedback responses recorded yet."}</p>
      `}
    </section>

    <section class="f-card">
      <div class="f-card-head">
        <h3>${isTe ? "గత సలహాలు" : "Recent Recommendations"}</h3>
        <span class="km-badge neutral">${recs.length}</span>
      </div>
      ${recs.length ? recs.slice(0, 15).map(r => `
        <div class="f-history-item">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>${esc(isTe ? (r.title_te || r.code) : (r.title_en || r.code))}</strong>
            <span style="font-size:12.5px;color:var(--muted)">${esc(formatDateTime(r.ts, lang))}</span>
          </div>
          <p class="f-card-copy">${esc(isTe ? r.text_te : r.text_en)}</p>
          <div style="font-size:12px;color:var(--muted)">
            ${r.is_demo ? "DEMO · " : ""}${esc(r.sensor_source || "simulated")} · ${esc(r.weather_source || "simulated")}
          </div>
        </div>
      `).join("") : `
        <p class="f-card-copy">${isTe ? "ఇంకా చరిత్ర సేవ్ కాలేదు." : "No recommendation history entries yet."}</p>
      `}
    </section>
  `;
}
