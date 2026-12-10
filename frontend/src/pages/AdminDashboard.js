import { esc, fmt, fmtL } from "../utils/format.js";
import { renderDecisionEngineView } from "../components/admin/DecisionEngineView.js";

export function renderAdminDashboard({
  D,
  sim,
  crops,
  farmers,
  nodes,
  feedbackData,
  sensorSimMode,
}) {
  const realCount = farmers.filter(f => !f.is_demo).length;
  const demoCount = farmers.filter(f => f.is_demo).length;
  const sh = (D && D.decision && D.decision.sensor_health) || { status: "unknown", faulty: [], moisture_now: null };
  const wref = (D && D.decision && D.decision.weather_ref) || {};
  const adv = (D && D.advice) || {};
  const fbCounts = (feedbackData && feedbackData.counts) || { total: 0, done: 0 };

  const c = crops[sim.crop] || { season_days: 120 };
  const prog = Math.min(1, sim.day / c.season_days);
  const wSaved = 1460000 * prog * sim.area + sim.saved.w;
  const uSaved = 25 * prog * sim.area + sim.saved.u;
  const kwh = wSaved * 0.2 / 1000;
  const co2 = kwh * 0.675 + uSaved * 4.16;

  return `
    <section class="kpi-grid" aria-label="Overview KPIs">
      <article class="a-kpi">
        <span class="k">Farmers &amp; Fields</span>
        <span class="v">${farmers.length}</span>
        <span class="s">${realCount} registered · ${demoCount} demo</span>
      </article>
      <article class="a-kpi">
        <span class="k">Sensor Nodes</span>
        <span class="v">${nodes.length} real · 1 demo</span>
        <span class="s">Sim mode: ${esc(sensorSimMode)} · ${sh.faulty.length} fault(s)</span>
      </article>
      <article class="a-kpi">
        <span class="k">Soil Moisture Now</span>
        <span class="v">${sensorSimMode === "simulated" && sh.moisture_now != null ? sh.moisture_now.toFixed(1) + "%" : "Unavailable"}</span>
        <span class="s">Primary action: ${esc((D && D.decision && D.decision.primary) || "--")}</span>
      </article>
      <article class="a-kpi">
        <span class="k">Weather Source</span>
        <span class="v">${wref.live ? esc((wref.source && wref.source.name) || "Live") : "Simulated"}</span>
        <span class="s">24h rain: ${wref.rain_24h_mm ?? 0} mm · High ${wref.tmax_today ?? "--"}°C</span>
      </article>
    </section>

    ${renderDecisionEngineView({ D, sim, crops, sensorSimMode })}

    <div class="a-grid-2">
      <section class="a-card">
        <h3>Farmer Output Preview (Telugu / English / SMS) <span class="km-badge info">${esc(adv.code || "--")}</span></h3>
        ${adv.te ? `
          <div style="background:var(--phone);color:var(--phone-ink);border-radius:14px;padding:14px;display:grid;gap:6px">
            <div class="te" style="font-size:17px;font-weight:700">${esc(adv.te.title)} — ${esc(adv.te.text)}</div>
            <div style="font-size:13.5px;opacity:.85">${esc(adv.en.title)} — ${esc(adv.en.text)}</div>
          </div>
        ` : ""}
        ${adv.sms ? `
          <div class="sms-preview">${esc(adv.sms.te.text)}</div>
          <div class="sub">Telugu SMS: ${adv.sms.te.chars} chars (${adv.sms.te.segments} part(s)) · English SMS: ${adv.sms.en.chars} chars (${adv.sms.en.segments} part(s))</div>
        ` : ""}
      </section>

      <section class="a-card">
        <h3>Estimated Season Impact <span class="km-badge warn">Unvalidated brief estimates</span></h3>
        <p class="sub">Baseline projections from project brief (to be validated in pilot); feedback logged: ${fbCounts.total} (${fbCounts.done} done).</p>
        <div class="kpi-grid" style="grid-template-columns:repeat(2,minmax(0,1fr))">
          <div class="a-kpi"><span class="k">Water Saved</span><span class="v" style="color:var(--water)">${fmtL(wSaved)}</span></div>
          <div class="a-kpi"><span class="k">Urea Avoided</span><span class="v" style="color:var(--soil)">${uSaved.toFixed(1)} kg</span></div>
          <div class="a-kpi"><span class="k">Pumping Energy</span><span class="v" style="color:var(--leaf)">${fmt(kwh)} kWh</span></div>
          <div class="a-kpi"><span class="k">CO₂e Avoided</span><span class="v" style="color:var(--leaf)">${fmt(co2)} kg</span></div>
        </div>
      </section>
    </div>
  `;
}
