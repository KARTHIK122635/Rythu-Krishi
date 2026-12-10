import { esc, fmtL } from "../../utils/format.js";
import { renderMoistureChartSvg } from "../../utils/charts.js";
import { ACRE_M2, STAGE_KEYS, stageIdx } from "../../utils/simulation.js";

const STAGE_NAMES = ["Establishment", "Vegetative", "Flowering / panicle", "Maturity"];

export function renderDecisionEngineView({ D, sim, crops, sensorSimMode = "simulated" }) {
  if (!D || !D.decision) {
    return `<section class="a-card"><h3>AI Decision Engine</h3><p class="sub">Waiting for backend decision response...</p></section>`;
  }
  const irr = D.decision.irrigation || {};
  const nut = D.decision.nutrients || {};
  const health = D.decision.sensor_health || {};
  const wref = D.decision.weather_ref || {};
  const c = crops[sim.crop] || { name_en: sim.crop, usual_irrigation_mm: 45, usual_urea_kg_acre: 45, season_days: 120 };
  const stName = STAGE_NAMES[stageIdx(crops, sim.crop, sim.day)];
  const chartData = renderMoistureChartSvg(D, sim);

  const usualL = c.usual_irrigation_mm * sim.area * ACRE_M2;
  let wCls = "good", wHtml = "";
  if (sensorSimMode !== "simulated") {
    wCls = "bad";
    wHtml = `<strong>Safety Hold (${esc(sensorSimMode.toUpperCase())})</strong>Soil readings are ${esc(sensorSimMode)}. Exact irrigation quantity withheld.`;
  } else if (irr.action === "irrigate_now") {
    wCls = "bad";
    wHtml = `<strong>Irrigate now: ${Math.round(irr.net_mm)} mm</strong>${fmtL(irr.litres)} L, ~${irr.pump_minutes} min pumping. Moisture near stress point.`;
  } else if (irr.action === "irrigate_evening") {
    wCls = "warn";
    wHtml = `<strong>Irrigate evening: ${Math.round(irr.net_mm)} mm</strong>${fmtL(irr.litres)} L, ~${irr.pump_minutes} min pumping at 18:00.`;
  } else if (irr.action === "wait_rain") {
    wCls = "info";
    wHtml = `<strong>Hold irrigation — rain coming</strong>${irr.rain_next_24h_mm} mm due in 24 h. Saves ~${fmtL(usualL)} L vs baseline.`;
  } else if (irr.action === "no_data") {
    wCls = "bad";
    wHtml = `<strong>No advice</strong>All probes failed validation; irrigation output suppressed.`;
  } else {
    wCls = "good";
    wHtml = `<strong>No irrigation needed</strong>Moisture stays above refill point ${irr.hours_to_refill == null ? "for 72 h" : `for ~${Math.max(1, Math.round(irr.hours_to_refill / 24))} day(s)`}.`;
  }

  const AXIS = { N: [0, 500], P: [0, 90], K: [0, 400] };
  const st = nut.status || {};
  const npkHtml = ["N", "P", "K"].filter(k => st[k]).map(k => {
    const s = st[k], [lo, hi] = AXIS[k];
    const p = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100)).toFixed(1);
    const dotCol = s.state === "ok" ? "var(--good)" : s.state === "low" ? "var(--warn)" : "var(--water)";
    return `
      <div class="bar">
        <b>${k}</b>
        <div class="track">
          <div class="band" style="left:${p(s.low)}%;width:${p(s.high) - p(s.low)}%"></div>
          <div class="dot" style="left:${p(s.value)}%;background:${dotCol}"></div>
        </div>
        <span class="val">${Math.round(s.value)} <span class="km-badge ${s.state === "ok" ? "good" : "warn"}">${esc(s.state)}</span></span>
      </div>
    `;
  }).join("");

  const doses = (nut.doses || []).map(d => `${d.kg_per_acre} kg ${d.product === "mop" ? "MOP" : d.product === "dap" ? "DAP" : "urea"}`).join(" + ");
  let nCls = "good", nHtml = "";
  if (sensorSimMode !== "simulated" || nut.action === "no_data") {
    nCls = "warn";
    nHtml = `<strong>Nutrient advice withheld</strong>Requires valid soil NPK data.`;
  } else if (nut.action === "hold_rain") {
    nCls = "info";
    nHtml = `<strong>Hold fertiliser until after rain</strong>${nut.rain_next_48h_mm} mm due in 48 h (hold threshold 15 mm).`;
  } else if (nut.action === "apply") {
    nCls = "warn";
    nHtml = `<strong>Apply ${esc(doses)} per acre</strong>Capped per split application. Baseline blanket dose: ${c.usual_urea_kg_acre} kg urea.`;
  } else {
    nCls = "good";
    nHtml = `<strong>No fertiliser needed</strong>NPK within illustrative ${stName.toLowerCase()} target bands.`;
  }

  return `
    <div class="a-grid-2">
      <section class="a-card">
        <h3>Irrigation Forecaster <span class="km-badge info">FAO-56 rule-based active · LSTM planned</span></h3>
        <p class="sub">Hargreaves ET0 × Kc (${esc(STAGE_KEYS[stageIdx(crops, sim.crop, sim.day)])}) + seepage loss. 72-h projection.</p>
        <svg class="chart" viewBox="0 0 640 270" role="img" aria-label="Soil moisture trajectory chart">${chartData.svg}</svg>
        <div class="legend">
          <span><i style="background:var(--ink)"></i>Measured</span>
          <span><i style="background:var(--water);opacity:.6"></i>No irrigation</span>
          <span><i style="background:var(--leaf)"></i>With advice</span>
          <span><i style="background:var(--good-bg);border:1px dashed var(--good);height:9px"></i>Healthy band</span>
        </div>
        ${chartData.facts.length ? `
          <div class="facts">
            ${chartData.facts.map(([k, v]) => `<div class="fact"><div class="k">${esc(k)}</div><div class="v">${esc(v)}</div></div>`).join("")}
          </div>
        ` : ""}
        <div class="decision ${wCls}">${wHtml}</div>
        <div class="refline ${wref.live ? "live" : ""}">
          Weather input: <strong>${wref.live ? esc((wref.source && wref.source.name) || "Live") : "Simulated"}</strong> ·
          Rain 24h: ${wref.rain_24h_mm ?? 0} mm · 48h: ${wref.rain_48h_mm ?? 0} mm · ET0: ${wref.et0_mm_day ?? "--"} mm/day
        </div>
      </section>

      <section class="a-card">
        <h3>Nutrient Advisor &amp; Validation <span class="km-badge info">Rule-based caps · XGBoost planned</span></h3>
        <p class="sub">Illustrative Soil Health Card bands (kg/ha) — requires ANGRAU / KVK agronomic validation.</p>
        <div class="npk">${npkHtml || `<p class="sub">No NPK readings active.</p>`}</div>
        <div class="decision ${nCls}">${nHtml}</div>
        <div class="decision ${health.status === "ok" ? "good" : health.status === "fault_found" ? "warn" : "bad"}">
          <strong>Sensor Validation: ${esc(health.status || "unknown")}</strong>
          Healthy probes: ${(health.healthy_ids || []).join(", ") || "None"} ·
          Faulty: ${(health.faulty || []).map(f => `${f.id} (${f.reason})`).join(", ") || "None"}
        </div>
      </section>
    </div>
  `;
}
