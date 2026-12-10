import { esc } from "../../utils/format.js";
import { SCENARIOS } from "../../utils/simulation.js";

export function renderAdminShell({
  activeTab,
  sim,
  activeScenario,
  theme,
  adminAuthorised,
  apiError,
  contentHtml,
}) {
  const nav = [
    { id: "overview", icon: "📊", label: "Overview & AI Engine" },
    { id: "sensors", icon: "📡", label: "Sensor Monitoring" },
    { id: "weather", icon: "🌦️", label: "Weather Monitoring" },
    { id: "system", icon: "🛠️", label: "System & Admin Tools" },
  ];

  const clockStr = new Date(sim.startDate.getTime() + sim.t * 3600e3).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return `
    <div class="admin-shell">
      <aside class="admin-sidebar" aria-label="Admin navigation">
        <div class="brand-lockup">
          <div class="brand-mark" style="width:40px;height:40px;border-radius:11px" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <path d="M12 21V11" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
              <path d="M12 12c0-4 3-7 8-7 0 5-3 8-8 7Z" fill="#fff"/>
              <path d="M12 15c0-3-2.5-5.5-7-5.5 0 4 2.5 6.5 7 5.5Z" fill="#fff" opacity=".8"/>
            </svg>
          </div>
          <div>
            <strong style="font-size:16px">Kisan Mitra</strong>
            <div style="font-size:12px;color:var(--muted)">Technician Console</div>
          </div>
        </div>

        <nav class="admin-nav-list">
          ${nav.map(item => `
            <button type="button" class="admin-nav-btn" data-admin-tab="${item.id}" aria-current="${activeTab === item.id ? "page" : "false"}">
              <span aria-hidden="true">${item.icon}</span>
              <span>${esc(item.label)}</span>
            </button>
          `).join("")}
        </nav>

        <div class="admin-side-foot">
          <div style="font-size:12px;color:var(--muted)">
            Role: <span class="km-badge ${adminAuthorised ? "good" : "neutral"}">${adminAuthorised ? "Admin Unlocked" : "Technician View"}</span>
          </div>
          <button type="button" class="btn" id="admin-to-farmer-btn">🌾 Open Farmer Mode</button>
          <button type="button" class="btn" id="switch-mode-btn">⇄ Role Selection</button>
        </div>
      </aside>

      <main class="admin-main">
        <header class="admin-topbar">
          <div>
            <h1>Kisan Mitra · Technical Operations</h1>
            <p class="sub">Rule-based FAO-56 &amp; ICAR prototype · Node KM-01 (DEMO simulated) + Live API / LoRaWAN intake</p>
          </div>

          <div class="admin-clock-bar">
            <span class="admin-time-pill" id="a-clock">${esc(clockStr)}</span>
            <button type="button" class="btn primary" id="a-play-btn" aria-pressed="${sim.running}">${sim.running ? "Pause" : "Play"}</button>
            <div class="seg" role="group" aria-label="Simulation speed">
              <button type="button" data-a-speed="1" aria-pressed="${sim.speed === 1}">1 h / 2 s</button>
              <button type="button" data-a-speed="4" aria-pressed="${sim.speed === 4}">4×</button>
            </div>
            <div class="seg" role="group" aria-label="Admin theme">
              <button type="button" data-a-theme="light" aria-pressed="${theme !== "dark"}">Light</button>
              <button type="button" data-a-theme="dark" aria-pressed="${theme === "dark"}">Dark</button>
            </div>
          </div>
        </header>

        <section class="scen-strip" aria-label="Demo scenario simulator">
          <strong style="font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)">Demo Scenarios (Simulated)</strong>
          ${SCENARIOS.map(s => `
            <button type="button" class="chip" data-a-scen="${s.id}" aria-pressed="${activeScenario === s.id}">${esc(s.name)}</button>
          `).join("")}
        </section>

        ${apiError ? `
          <div class="km-banner bad" role="alert">
            <span>API connection notice: ${esc(apiError)}</span>
            <button type="button" class="btn" id="retry-api-btn">Retry</button>
          </div>
        ` : ""}

        ${contentHtml}
      </main>
    </div>
  `;
}
