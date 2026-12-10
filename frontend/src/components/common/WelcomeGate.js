import { STRINGS, pickText } from "../../context/LanguageContext.js";

export function renderWelcomeGate({ lang, onSelectLang, onEnterFarmer, onEnterAdmin }) {
  const isTe = lang === "te";
  return `
    <div class="welcome-shell">
      <div class="welcome-inner">
        <div class="welcome-topbar">
          <div class="brand-lockup">
            <div class="brand-mark" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none">
                <path d="M12 21V11" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M12 12c0-4 3-7 8-7 0 5-3 8-8 7Z" fill="#fff"/>
                <path d="M12 15c0-3-2.5-5.5-7-5.5 0 4 2.5 6.5 7 5.5Z" fill="#fff" opacity=".8"/>
              </svg>
            </div>
            <div>
              <strong style="font-size:18px;color:var(--primary)">${pickText(STRINGS.brandTitle, lang)}</strong>
              <div style="font-size:13px;color:var(--muted)">KriSNaY · The Apollo University</div>
            </div>
          </div>

          <div class="lang-pill" role="group" aria-label="Language selection">
            <button type="button" data-pick-lang="te" aria-pressed="${isTe}">తెలుగు</button>
            <button type="button" data-pick-lang="en" aria-pressed="${!isTe}">English</button>
          </div>
        </div>

        <section class="welcome-hero">
          <h1>KISAN MITRA</h1>
          <p class="te">AI-Powered Soil &amp; Water Intelligence for Small Farmers</p>
          <p class="te" style="font-size:17px;color:var(--primary);font-weight:600">
            ${isTe ? "మీ పొలానికి నీరు, ఎరువు, వాతావరణంపై సులభమైన తెలుగు మార్గదర్శి" : "Simple Telugu & English field guidance for farmers, plus full telemetry for technicians"}
          </p>
        </section>

        <section class="role-grid" aria-label="Select interface mode">
          <button type="button" class="role-card farmer-pick" id="enter-farmer-btn">
            <div class="role-icon" aria-hidden="true">🌾</div>
            <div>
              <h2 class="te">రైతు / Farmer</h2>
              <p class="role-sub te">
                ${isTe
                  ? "తెలుగులో సులభమైన నీరు, ఎరువు, వర్షం సలహాలు మరియు వాయిస్ సహాయం."
                  : "Simple visual water, rain and fertiliser advice in Telugu with voice support."}
              </p>
            </div>
            <span class="role-cta te">నా పొలాన్ని చూడండి · ${isTe ? "తెలుగు" : "See My Farm"} →</span>
          </button>

          <button type="button" class="role-card admin-pick" id="enter-admin-btn">
            <div class="role-icon" aria-hidden="true">📊</div>
            <div>
              <h2>Admin / Technician</h2>
              <p class="role-sub">
                ${isTe
                  ? "సెన్సార్లు, FAO-56 ఇంజిన్, వాతావరణ గ్రాఫ్‌లు, సిస్టమ్ ఆరోగ్యం మరియు రైతుల నమోదు."
                  : "Sensor monitoring, FAO-56 forecast charts, live/IMD weather, system health & diagnostics."}
              </p>
            </div>
            <span class="role-cta">Open Technical Dashboard →</span>
          </button>
        </section>

        <p class="welcome-note">
          ${isTe
            ? "ప్రోటోటైప్ గమనిక: నమూనా సెన్సార్ డేటా DEMO గా స్పష్టంగా చూపబడుతుంది. పంట సలహాలకు నిపుణుల పరిశీలన అవసరం."
            : "Prototype notice: Simulated sensor data is clearly marked DEMO. Agronomic values require KVK/ANGRAU validation before field use."}
        </p>
      </div>
    </div>
  `;
}
