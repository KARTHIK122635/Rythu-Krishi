import { STRINGS, pickText } from "../../context/LanguageContext.js";
import { esc } from "../../utils/format.js";

export function renderFarmerShell({ lang, farmer, activeTab, online, isDemo, toastMsg, contentHtml }) {
  const isTe = lang === "te";
  const farmerName = isTe ? (farmer.name_te || farmer.name) : farmer.name;
  const fieldName = isTe ? (farmer.field_name_te || farmer.field_name) : farmer.field_name;
  const greeting = isTe ? `నమస్కారం ${farmerName} గారు!` : `Namaskaram ${farmerName}!`;
  const toastText = typeof toastMsg === "string" ? toastMsg : (toastMsg ? (toastMsg[lang] || toastMsg.en || toastMsg.te) : "");

  const navItems = [
    { id: "home", icon: "🏠", label: pickText(STRINGS.navHome, lang) },
    { id: "field", icon: "🌾", label: pickText(STRINGS.navField, lang) },
    { id: "advice", icon: "💧", label: pickText(STRINGS.navAdvice, lang) },
    { id: "history", icon: "🕒", label: pickText(STRINGS.navHistory, lang) },
  ];

  return `
    <div class="farmer-shell">
      <header class="farmer-header">
        <div class="farmer-header-inner">
          <div class="farmer-brand">
            <div class="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M12 21V11" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
                <path d="M12 12c0-4 3-7 8-7 0 5-3 8-8 7Z" fill="#fff"/>
                <path d="M12 15c0-3-2.5-5.5-7-5.5 0 4 2.5 6.5 7 5.5Z" fill="#fff" opacity=".8"/>
              </svg>
            </div>
            <div>
              <div class="farmer-greeting te">${esc(greeting)}</div>
              <div class="farmer-field-tag">
                <span>${esc(fieldName)}</span>
                ${isDemo ? `<span class="km-badge warn">DEMO</span>` : ""}
              </div>
            </div>
          </div>

          <div class="farmer-controls">
            <span class="conn-pill ${online ? "" : "offline"}" title="${online ? "Connected" : "Offline"}">
              <span class="conn-dot"></span>
              <span>${online ? pickText(STRINGS.online, lang) : pickText(STRINGS.offline, lang)}</span>
            </span>
            <div class="lang-pill" role="group" aria-label="Language toggle">
              <button type="button" data-pick-lang="te" aria-pressed="${isTe}">తెలుగు</button>
              <button type="button" data-pick-lang="en" aria-pressed="${!isTe}">EN</button>
            </div>
            <button type="button" class="mode-switch-btn" id="switch-mode-btn" title="Switch mode">
              ${isTe ? "మార్చు" : "Switch"}
            </button>
          </div>
        </div>
      </header>

      <main class="farmer-main">
        ${contentHtml}
      </main>

      ${toastText ? `<div class="f-toast" role="status" aria-live="polite">${esc(toastText)}</div>` : ""}

      <nav class="farmer-nav" aria-label="${isTe ? "రైతు మెనూ" : "Farmer navigation"}">
        <div class="farmer-nav-inner">
          ${navItems.map(item => `
            <button type="button" class="farmer-nav-btn" data-farmer-tab="${item.id}" aria-current="${activeTab === item.id ? "page" : "false"}">
              <span class="farmer-nav-icon" aria-hidden="true">${item.icon}</span>
              <span class="te">${esc(item.label)}</span>
            </button>
          `).join("")}
        </div>
      </nav>
    </div>
  `;
}
