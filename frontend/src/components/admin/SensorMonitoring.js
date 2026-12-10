import { esc, formatDateTime } from "../../utils/format.js";
import { probeReadings, STAGE_KEYS, stageIdx } from "../../utils/simulation.js";

const REASON_MAP = {
  missing_data: "missing data",
  out_of_range: "out of range",
  stuck: "stuck reading",
  disagrees_with_other_probes: "disagrees with median",
};

const STAGE_NAMES = ["Establishment", "Vegetative", "Flowering / panicle", "Maturity"];

export function renderSensorSimulationControls({ D, sim, crops, sensorSimMode }) {
  const probes = probeReadings(sim);
  const faultyList = (D && D.decision && D.decision.sensor_health && D.decision.sensor_health.faulty) || [];
  const sensorOf = id => faultyList.find(f => f.id === id);
  const c = crops[sim.crop] || { name_en: sim.crop, season_days: 120, kc: { development: 1.1 }, root_depth_mm: 300 };
  const st = stageIdx(crops, sim.crop, sim.day);
  const rm = sim.rain && sim.rain.at + sim.rain.dur > sim.t ? sim.rain.mm : 0;
  const rh = sim.rain ? Math.max(1, sim.rain.at - sim.t) : 24;
  const liveWx = sim.wx.mode !== "sim" && Boolean(sim.wx.live);
  const hod = new Date(sim.startDate.getTime() + sim.t * 3600e3).getHours();
  const isDay = hod >= 7 && hod < 18;

  return `
    <div class="a-grid-2">
      <section class="a-card">
        <h3>Simulated Node KM-01 (DEMO) <span class="km-badge warn">Simulated · LoRa −97 dBm</span></h3>
        <p class="sub">Interactive probe simulator &amp; safety test modes (missing / stale / faulty probe).</p>

        <div class="seg" role="group" aria-label="Sensor simulation state">
          <button type="button" data-a-sensor-mode="simulated" aria-pressed="${sensorSimMode === "simulated"}">Normal / Fault Sim</button>
          <button type="button" data-a-sensor-mode="missing" aria-pressed="${sensorSimMode === "missing"}">Missing Sensor</button>
          <button type="button" data-a-sensor-mode="stale" aria-pressed="${sensorSimMode === "stale"}">Stale Sensor</button>
        </div>

        <div class="probes">
          ${probes.map(p => {
            const f = sensorOf(p.id);
            const v = p.readings[p.readings.length - 1];
            const bad = sensorSimMode !== "simulated" || Boolean(f);
            return `<div class="probe ${bad ? "bad" : ""}">
              <div class="v">${sensorSimMode === "missing" ? "--" : v.toFixed(1) + "%"}</div>
              <div class="n">Probe ${p.id}${sensorSimMode !== "simulated" ? ` · ${sensorSimMode}` : (f ? " · fault" : "")}</div>
            </div>`;
          }).join("")}
        </div>

        <div class="slider-field">
          <label for="a-in-m">Soil moisture (true avg)</label>
          <output class="mono">${sim.theta.toFixed(1)} %</output>
          <input type="range" id="a-in-m" min="5" max="46" step="0.1" value="${sim.theta.toFixed(1)}">
        </div>
        <div class="slider-field">
          <label for="a-in-n">Nitrogen (N)</label>
          <output class="mono">${Math.round(sim.N)} kg/ha</output>
          <input type="range" id="a-in-n" min="100" max="500" step="1" value="${Math.round(sim.N)}">
        </div>
        <div class="slider-field">
          <label for="a-in-p">Phosphorus (P)</label>
          <output class="mono">${Math.round(sim.P)} kg/ha</output>
          <input type="range" id="a-in-p" min="2" max="90" step="1" value="${Math.round(sim.P)}">
        </div>
        <div class="slider-field">
          <label for="a-in-k">Potassium (K)</label>
          <output class="mono">${Math.round(sim.K)} kg/ha</output>
          <input type="range" id="a-in-k" min="40" max="400" step="1" value="${Math.round(sim.K)}">
        </div>
        <label style="display:flex;gap:8px;align-items:center;font-size:13.5px;padding-top:4px">
          <input type="checkbox" id="a-in-fault" ${sim.fault ? "checked" : ""} style="width:16px;height:16px;accent-color:var(--bad)">
          <span>Simulate faulty probe (P2 flat 2.0%)</span>
        </label>
      </section>

      <section class="a-card">
        <h3>Farm Profile &amp; Sensor Health Monitor <span class="km-badge info">Cross-probe check</span></h3>
        <div class="a-form-row">
          <label class="a-input">Crop
            <select id="a-in-crop">
              ${Object.entries(crops).map(([k, cr]) => `<option value="${k}" ${sim.crop === k ? "selected" : ""}>${esc(cr.name_en)} · ${esc(cr.name_te)}</option>`).join("")}
            </select>
          </label>
          <label class="a-input">Field size
            <select id="a-in-area">
              ${[0.5, 1, 2].map(a => `<option value="${a}" ${Number(sim.area) === a ? "selected" : ""}>${a} acre${a === 1 ? "" : "s"}</option>`).join("")}
            </select>
          </label>
          <label class="a-input">Pump flow
            <select id="a-in-flow">
              <option value="3" ${sim.flow === 3 ? "selected" : ""}>3 L/s (1 HP)</option>
              <option value="6" ${sim.flow === 6 ? "selected" : ""}>6 L/s (3 HP)</option>
              <option value="9" ${sim.flow === 9 ? "selected" : ""}>9 L/s (5 HP)</option>
            </select>
          </label>
          <label class="a-input">Day of season
            <select id="a-in-day">
              ${Array.from({ length: Math.floor(c.season_days / 5) + 1 }, (_, i) => i * 5).map(d => {
                const si = stageIdx(crops, sim.crop, d);
                return `<option value="${d}" ${Math.round(sim.day / 5) * 5 === d ? "selected" : ""}>Day ${d} · ${STAGE_NAMES[si]}</option>`;
              }).join("")}
            </select>
          </label>
        </div>
        <p class="sub">${esc(c.name_en)} · ${STAGE_NAMES[st]} · Kc ${c.kc[STAGE_KEYS[st]]} · root depth ~${c.root_depth_mm / 10} cm</p>

        <div class="slider-field">
          <label for="a-in-t">Sim Max Temp Today</label>
          <output class="mono">${liveWx ? "live" : sim.tmax.toFixed(1) + " °C"}</output>
          <input type="range" id="a-in-t" min="24" max="42" step="0.5" value="${sim.tmax}" ${liveWx ? "disabled" : ""}>
        </div>
        <div class="slider-field">
          <label for="a-in-r">Sim Rain Expected</label>
          <output class="mono">${liveWx ? "live" : (rm ? rm + " mm" : "None")}</output>
          <input type="range" id="a-in-r" min="0" max="60" step="1" value="${rm}" ${liveWx ? "disabled" : ""}>
        </div>
        <div class="slider-field">
          <label for="a-in-rh">Sim Rain Starts In</label>
          <output class="mono">${liveWx ? "live" : (rm ? rh + " h" : "–")}</output>
          <input type="range" id="a-in-rh" min="1" max="70" step="1" value="${rh}" ${(liveWx || !rm) ? "disabled" : ""}>
        </div>

        <div style="border-top:1px solid var(--soft);padding-top:8px;display:grid;gap:6px">
          ${probes.map(p => {
            const f = sensorOf(p.id), v = p.readings[p.readings.length - 1];
            return `<div style="display:flex;justify-content:space-between;align-items:center;font-size:13px">
              <span>Moisture probe ${p.id} · <span class="mono">${v.toFixed(1)}%</span>${f ? ` · excluded (${esc(REASON_MAP[f.reason] || f.reason)})` : ""}</span>
              <span class="km-badge ${f ? "bad" : "good"}">${f ? "Anomaly" : "Healthy"}</span>
            </div>`;
          }).join("")}
          <div style="display:flex;justify-content:space-between;align-items:center;font-size:13px">
            <span>Battery <span class="mono">${sim.bat.toFixed(2)} V</span> · solar ${isDay ? "charging" : "idle (night)"}</span>
            <span class="km-badge ${sim.bat > 3.6 ? "good" : "warn"}">${sim.bat > 3.6 ? "OK" : "Low"}</span>
          </div>
        </div>
      </section>
    </div>
  `;
}

export function renderRealNodesTable({ nodes, simFeed, lang }) {
  return `
    <div class="a-grid-2">
      <section class="a-card">
        <h3>Real Ingested Field Nodes (/api/nodes) <span class="km-badge ${nodes.length ? "good" : "neutral"}">${nodes.length} real node(s)</span></h3>
        <p class="sub">Packets received at <code>/api/ingest</code> or <code>/api/lorawan/uplink</code> stored in <code>data/readings.jsonl</code>.</p>
        ${nodes.length ? `
          <div class="table-wrap">
            <table class="a-table">
              <thead>
                <tr><th>Node</th><th>Transport / RSSI</th><th>Battery</th><th>NPK</th><th>Health</th><th>Last Seen</th></tr>
              </thead>
              <tbody>
                ${nodes.map(n => `
                  <tr>
                    <td><strong>${esc(n.node)}</strong><br><span class="sub">${n.packets_count} pkts</span></td>
                    <td>${esc(n.transport)}<br><span class="mono">${n.rssi ?? "--"} dBm</span></td>
                    <td class="mono">${n.bat != null ? n.bat + " V" : "--"}</td>
                    <td>${n.npk_calibrated ? `N:${n.npk.N} P:${n.npk.P} K:${n.npk.K}` : `Raw (uncalibrated)`}</td>
                    <td>
                      <span class="km-badge ${n.stale ? "warn" : (n.sensor_health.status === "ok" ? "good" : "bad")}">
                        ${n.stale ? "Stale" : esc(n.sensor_health.status)}
                      </span>
                    </td>
                    <td>${esc(formatDateTime(n.last_seen, "en"))}<br><span class="sub">${n.age_minutes != null ? n.age_minutes + " min ago" : ""}</span></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        ` : `<p class="sub">No hardware uplink packets ingested yet. Use the packet tester below to simulate an ESP32/4G uplink to <code>/api/ingest</code>.</p>`}
        <div>
          <button type="button" class="btn" id="a-send-sample-ingest">Send Test Packet to /api/ingest (KM-TEST-01)</button>
        </div>
      </section>

      <section class="a-card">
        <h3>Simulated Telemetry Packet Stream <span class="km-badge warn">DEMO · KM-01</span></h3>
        <p class="sub">Synthetic LoRa / GSM frames generated by the browser simulator.</p>
        <div class="feed-box" tabindex="0">${esc(simFeed.slice(-30).reverse().join("\n"))}</div>
      </section>
    </div>
  `;
}
