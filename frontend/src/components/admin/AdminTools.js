import { esc, formatDateTime } from "../../utils/format.js";

export function renderAdminTools({
  farmers,
  feedbackData,
  historyData,
  systemStatus,
  logs,
  adminConfig,
  adminAuthorised,
  authError,
}) {
  const fbItems = (feedbackData && feedbackData.items) || [];
  const fbCounts = (feedbackData && feedbackData.counts) || { total: 0, done: 0, later: 0, skip: 0, help: 0 };
  const caps = (systemStatus && systemStatus.capabilities) || {};
  const cfg = adminConfig || (systemStatus && systemStatus.config) || {};

  return `
    <div class="a-grid-2">
      <!-- Farmer & Field Management -->
      <section class="a-card">
        <h3>Farmer &amp; Field Registry <span class="km-badge info">${farmers.length} profile(s)</span></h3>
        <div class="table-wrap">
          <table class="a-table">
            <thead><tr><th>Farmer / Field</th><th>Crop &amp; Stage</th><th>Sensor</th><th>Actions</th></tr></thead>
            <tbody>
              ${farmers.map(f => `
                <tr>
                  <td>
                    <strong>${esc(f.name)}</strong> (${esc(f.village)})<br>
                    <span class="sub">${esc(f.field_name)}</span>
                  </td>
                  <td>${esc(f.crop)} · ${esc(f.stage)}<br><span class="sub">${f.area_acres} ac · ${esc(f.irrigation_method)}</span></td>
                  <td>
                    <span class="km-badge ${f.is_demo ? "warn" : (f.node_id ? "good" : "neutral")}">
                      ${f.is_demo ? "DEMO (sim)" : (f.node_id || "None")}
                    </span>
                  </td>
                  <td>
                    ${f.id === "demo-ramaiah"
                      ? `<span class="sub">Built-in demo</span>`
                      : `<button type="button" class="btn danger" data-a-del-farmer="${esc(f.id)}" ${!adminAuthorised ? "disabled title='Unlock Admin role first'" : ""}>Delete</button>`}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
        <div>
          <button type="button" class="btn primary" id="a-assisted-register-btn">+ Assisted Farmer Registration</button>
        </div>
      </section>

      <!-- Feedback Monitoring -->
      <section class="a-card">
        <h3>Feedback Monitoring <span class="km-badge neutral">${fbCounts.total} logged</span></h3>
        <p class="sub">Done: ${fbCounts.done} · Later: ${fbCounts.later} · Skip: ${fbCounts.skip} · Help: ${fbCounts.help} (all self-reported, not verified outcomes).</p>
        <div class="table-wrap" style="max-height:240px;overflow:auto">
          <table class="a-table">
            <thead><tr><th>Time</th><th>Code</th><th>Response</th><th>Context</th></tr></thead>
            <tbody>
              ${fbItems.length ? fbItems.slice(0, 20).map(x => `
                <tr>
                  <td class="mono">${esc(formatDateTime(x.ts, "en"))}</td>
                  <td>${esc(x.advice_code)}</td>
                  <td><span class="km-badge ${x.response === "done" ? "good" : x.response === "help" ? "info" : "warn"}">${esc(x.response)}</span></td>
                  <td>${x.is_demo ? "DEMO · " : ""}${esc(x.scenario_id || x.field_name || "field")}</td>
                </tr>
              `).join("") : `<tr><td colspan="4" class="sub">No feedback logged yet.</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>
    </div>

    <div class="a-grid-2">
      <!-- System Health & Capabilities -->
      <section class="a-card">
        <h3>System Health &amp; Model Status <span class="km-badge ${systemStatus && systemStatus.ok ? "good" : "warn"}">${systemStatus && systemStatus.ok ? "Backend OK" : "Offline / Unknown"}</span></h3>
        <p class="sub">Honest module status — ML models and external voice/SMS gateways are marked planned until integrated.</p>
        <div class="table-wrap">
          <table class="a-table">
            <thead><tr><th>Component</th><th>Status</th></tr></thead>
            <tbody>
              ${Object.entries(caps).map(([k, v]) => `
                <tr>
                  <td><code>${esc(k)}</code></td>
                  <td><span class="km-badge ${String(v).startsWith("active") ? "good" : "neutral"}">${esc(v)}</span></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>

      <!-- Protected Admin Configuration + Operational Logs -->
      <section class="a-card">
        <h3>Configuration Management <span class="km-badge ${adminAuthorised ? "good" : "warn"}">${adminAuthorised ? "Authorised" : "Locked"}</span></h3>
        ${!adminAuthorised ? `
          <p class="sub">Sensitive configuration changes &amp; profile deletion require administrator authorisation.</p>
          <form id="a-auth-form" style="display:flex;gap:8px;flex-wrap:wrap">
            <input type="password" id="a-passcode-input" class="btn" placeholder="Admin passcode (demo: krisnay-admin)" style="flex:1;min-width:180px">
            <button type="submit" class="btn primary">Unlock Admin</button>
          </form>
          ${authError ? `<div class="km-banner bad">${esc(authError)}</div>` : ""}
        ` : `
          <form id="a-config-form" class="a-form-row">
            <label class="a-input">Default Location
              <select id="cfg-loc">
                <option value="tirupati" ${cfg.default_location === "tirupati" ? "selected" : ""}>Tirupati</option>
                <option value="chittoor" ${cfg.default_location === "chittoor" ? "selected" : ""}>Chittoor</option>
                <option value="madanapalle" ${cfg.default_location === "madanapalle" ? "selected" : ""}>Madanapalle</option>
              </select>
            </label>
            <label class="a-input">Stale Sensor Threshold (min)
              <input type="number" id="cfg-stale" min="5" max="10080" value="${esc(cfg.stale_threshold_minutes || 120)}">
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px">
              <input type="checkbox" id="cfg-demo" ${cfg.allow_demo_in_farmer_mode !== false ? "checked" : ""}> Allow Demo in Farmer Mode
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:13px">
              <input type="checkbox" id="cfg-banner" ${cfg.require_expert_banner !== false ? "checked" : ""}> Require Expert Validation Notice
            </label>
            <div style="grid-column:1/-1">
              <button type="submit" class="btn primary">Save Configuration</button>
            </div>
          </form>
        `}

        <h3 style="margin-top:8px">Operational &amp; Error Logs</h3>
        <div class="feed-box" style="max-height:170px">
          ${logs.length ? esc(logs.map(l => `[${l.ts}] ${l.level.toUpperCase()} (${l.component}): ${l.message}`).join("\n")) : "No recent operational log events."}
        </div>
      </section>
    </div>

    <section class="a-card">
      <h3>Recommendation History (${((historyData && historyData.recommendations) || []).length})</h3>
      <div class="table-wrap" style="max-height:200px;overflow:auto">
        <table class="a-table">
          <thead><tr><th>Time</th><th>Farmer</th><th>Crop</th><th>Code</th><th>Source</th></tr></thead>
          <tbody>
            ${((historyData && historyData.recommendations) || []).slice(0, 20).map(r => `
              <tr>
                <td class="mono">${esc(formatDateTime(r.ts, "en"))}</td>
                <td>${esc(r.farmer_id)}</td>
                <td>${esc(r.crop)} (${esc(r.stage)})</td>
                <td><strong>${esc(r.code)}</strong></td>
                <td>${r.is_demo ? "DEMO · " : ""}${esc(r.sensor_source)} / ${esc(r.weather_source)}</td>
              </tr>
            `).join("") || `<tr><td colspan="5" class="sub">No recommendation history recorded yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </section>
  `;
}
