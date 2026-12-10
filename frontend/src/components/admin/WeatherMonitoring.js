import { esc } from "../../utils/format.js";
import { renderWeatherChartSvg } from "../../utils/charts.js";
import { isWeatherLive } from "../../utils/simulation.js";

export function renderWeatherMonitoring({ sim, imdClasses }) {
  const w = sim.wx;
  const live = isWeatherLive(sim);
  const imd = w.mode === "imd";
  const chart = renderWeatherChartSvg(sim);
  const t = x => new Date(x).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  let statusText = "Simulated weather from the temperature and rain sliders (DEMO).";
  let statusWarn = Boolean(w.err);
  if (w.err) statusText = w.err;
  else if (live && imd) statusText = `${w.live.location} · official IMD forecast entered manually${w.live.issued_on ? " (bulletin " + w.live.issued_on + ")" : ""}.`;
  else if (live) statusText = `${w.live.location} · synced ${t(w.live.fetched_at)}${w.live.warning ? " · " + w.live.warning : ""} · Auto re-sync every 15 min.`;

  return `
    <section class="a-card">
      <h3>
        Weather Forecast Monitor
        <span class="km-badge ${live ? "good" : "warn"}">${live ? (imd ? "IMD · Entered" : `${esc(w.live.source)} · Live`) : "Simulated (DEMO)"}</span>
      </h3>
      <p class="sub">72-hour temperature and precipitation. Simulated data is never labeled as live weather.</p>

      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center">
        <div class="seg" role="group" aria-label="Weather source">
          <button type="button" data-a-wx="sim" aria-pressed="${w.ui === "sim"}">Simulated</button>
          <button type="button" data-a-wx="live" aria-pressed="${w.ui === "live"}">Live</button>
          <button type="button" data-a-wx="imd" aria-pressed="${w.ui === "imd"}">IMD Manual</button>
        </div>
        <select id="a-wx-loc" class="btn" aria-label="Weather location">
          <option value="tirupati" ${w.loc === "tirupati" ? "selected" : ""}>Tirupati</option>
          <option value="chittoor" ${w.loc === "chittoor" ? "selected" : ""}>Chittoor</option>
          <option value="madanapalle" ${w.loc === "madanapalle" ? "selected" : ""}>Madanapalle</option>
        </select>
        <select id="a-wx-prov" class="btn" aria-label="Forecast provider">
          <option value="auto" ${w.prov === "auto" ? "selected" : ""}>Auto (Open-Meteo / AccuWeather)</option>
          <option value="accuweather" ${w.prov === "accuweather" ? "selected" : ""}>AccuWeather</option>
          <option value="open-meteo" ${w.prov === "open-meteo" ? "selected" : ""}>Open-Meteo</option>
        </select>
        <button type="button" class="btn primary" id="a-wx-sync">Sync live now</button>
      </div>

      ${w.ui === "imd" ? `
        <div class="imdform">
          <p class="sub" style="margin-bottom:6px">Enter values from <a href="https://mausam.imd.gov.in" target="_blank" rel="noopener">mausam.imd.gov.in</a> district forecast or KVK agromet bulletin:</p>
          <div class="imdhead"><span>Day</span><span>Max °C</span><span>Min °C</span><span>IMD 24-h Rain Category</span></div>
          <div id="a-imd-rows">
            ${["Today", "Day +1", "Day +2", "Day +3"].map((lbl, idx) => `
              <div class="imdrow">
                <span>${lbl}</span>
                <input class="i-max" type="number" step="0.5" value="33" aria-label="${lbl} max C">
                <input class="i-min" type="number" step="0.5" value="24" aria-label="${lbl} min C">
                <select class="i-cat" aria-label="${lbl} IMD rain class">
                  ${(imdClasses || []).map(c => `<option value="${esc(c.id)}" ${idx === 1 && c.id === "none" ? "selected" : ""}>${esc(c.label)} (${c.id === "none" ? "0" : `${c.lo}-${c.hi}`} mm)</option>`).join("")}
                </select>
              </div>
            `).join("")}
          </div>
          <div style="display:flex;gap:10px;align-items:center;margin-top:8px;flex-wrap:wrap">
            <label class="sub">Bulletin date <input type="date" id="a-imd-date" value="${new Date().toISOString().slice(0, 10)}"></label>
            <button type="button" class="btn primary" id="a-imd-apply">Apply IMD Forecast</button>
          </div>
        </div>
      ` : ""}

      <div class="sub" style="color:${statusWarn ? "var(--warn)" : "var(--muted)"}">${esc(statusText)}</div>
      <svg class="chart" viewBox="0 0 640 230" role="img" aria-label="72 hour temperature and rain forecast">${chart.svg}</svg>
      <div class="legend">
        <span><i style="background:var(--soil)"></i>Temperature (°C)</span>
        <span><i style="background:var(--water);height:9px;opacity:.55"></i>Rain (mm/h)</span>
      </div>

      <div class="days">
        ${chart.dayTiles.map(d => `
          <div class="day">
            <div class="k">${esc(d.label)}</div>
            <div class="v">${d.tmax}° / ${d.tmin}°</div>
            <div class="r">${d.rain} mm${d.prob != null ? ` · ${d.prob}%` : ""}</div>
            ${d.imd ? `<div class="k">${esc(d.imd)}</div>` : ""}
          </div>
        `).join("")}
      </div>
    </section>
  `;
}
