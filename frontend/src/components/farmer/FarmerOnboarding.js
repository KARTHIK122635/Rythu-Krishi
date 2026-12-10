import { CROP_ICONS, IRRIGATION_METHODS, esc } from "../../utils/format.js";

const LOCATIONS = [
  { id: "tirupati", en: "Tirupati", te: "తిరుపతి" },
  { id: "chittoor", en: "Chittoor", te: "చిత్తూరు" },
  { id: "madanapalle", en: "Madanapalle", te: "మదనపల్లె" },
];

const SIZES = [0.5, 1, 2, 3, 5];

export function renderFarmerOnboarding({ lang, crops, draft, saving, error }) {
  const isTe = lang === "te";
  const cropEntries = Object.entries(crops || {});
  return `
    <form class="f-wizard" id="f-onboard-form">
      <div>
        <h2 style="font-size:22px;color:var(--primary)">${isTe ? "కొత్త పొలం / రైతు నమోదు" : "Register Farmer & Field"}</h2>
        <p class="f-card-copy">${isTe ? "8 సులభమైన వివరాలు నమోదు చేయండి. సెన్సార్ కాలిబ్రేషన్ అవసరం లేదు." : "Simple 8-item setup — no technical sensor calibration required."}</p>
      </div>

      ${error ? `<div class="km-banner bad">${esc(error)}</div>` : ""}

      <div class="f-form-group">
        <label for="ob-name">${isTe ? "1. రైతు పేరు" : "1. Farmer Name"}</label>
        <input id="ob-name" name="name" required value="${esc(draft.name || "")}" placeholder="${isTe ? "ఉదా: లక్ష్మి / రామయ్య" : "e.g. Lakshmi"}">
      </div>

      <div class="f-form-group">
        <label for="ob-village">${isTe ? "2. గ్రామం మరియు ప్రాంతం" : "2. Village & District Location"}</label>
        <input id="ob-village" name="village" required value="${esc(draft.village || "")}" placeholder="${isTe ? "ఉదా: రేణిగుంట" : "Village name"}">
        <select id="ob-location" name="location" aria-label="${isTe ? "ప్రాంతం" : "District location"}">
          ${LOCATIONS.map(l => `<option value="${l.id}" ${draft.location === l.id ? "selected" : ""}>${esc(isTe ? `${l.te} (${l.en})` : l.en)}</option>`).join("")}
        </select>
      </div>

      <div class="f-form-group">
        <label>${isTe ? "3. ఇష్టమైన భాష" : "3. Preferred Language"}</label>
        <div class="f-visual-grid">
          <button type="button" class="f-visual-choice" data-ob-lang="te" aria-pressed="${(draft.language || "te") === "te"}">🗣️ తెలుగు (Telugu)</button>
          <button type="button" class="f-visual-choice" data-ob-lang="en" aria-pressed="${draft.language === "en"}">🗣️ English</button>
        </div>
      </div>

      <div class="f-form-group">
        <label for="ob-field">${isTe ? "4. పొలం పేరు" : "4. Field Name"}</label>
        <input id="ob-field" name="field_name" required value="${esc(draft.field_name || "")}" placeholder="${isTe ? "ఉదా: తూర్పు వరి పొలం" : "e.g. East Paddy Plot"}">
      </div>

      <div class="f-form-group">
        <label>${isTe ? "5. పంట ఎంచుకోండి" : "5. Select Crop"}</label>
        <div class="f-visual-grid">
          ${cropEntries.map(([id, c]) => `
            <button type="button" class="f-visual-choice" data-ob-crop="${id}" aria-pressed="${(draft.crop || "paddy") === id}">
              <span style="font-size:24px">${CROP_ICONS[id] || "🌱"}</span>
              <span>${esc(isTe ? `${c.name_te} (${c.name_en})` : c.name_en)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <div class="f-form-group">
        <label for="ob-area">${isTe ? "6. పొలం విస్తీర్ణం (ఎకరాలు)" : "6. Field Size (Acres)"}</label>
        <div class="f-visual-grid">
          ${SIZES.map(sz => `
            <button type="button" class="f-visual-choice" data-ob-size="${sz}" aria-pressed="${Number(draft.area_acres || 1) === sz}">
              📐 ${sz} ${isTe ? (sz === 1 ? "ఎకరం" : "ఎకరాలు") : (sz === 1 ? "acre" : "acres")}
            </button>
          `).join("")}
        </div>
        <input id="ob-area" name="area_acres" type="number" step="0.1" min="0.1" max="500" value="${esc(draft.area_acres || 1)}">
      </div>

      <div class="f-form-group">
        <label for="ob-sowing">${isTe ? "7. నాటిన / విత్తిన తేదీ" : "7. Sowing / Planting Date"}</label>
        <input id="ob-sowing" name="sowing_date" type="date" value="${esc(draft.sowing_date || new Date().toISOString().slice(0, 10))}">
      </div>

      <div class="f-form-group">
        <label>${isTe ? "8. నీరు పెట్టే పద్ధతి" : "8. Available Irrigation Method"}</label>
        <div class="f-visual-grid">
          ${IRRIGATION_METHODS.map(m => `
            <button type="button" class="f-visual-choice" data-ob-irr="${m.id}" aria-pressed="${(draft.irrigation_method || "flood") === m.id}">
              <span style="font-size:22px">${m.icon}</span>
              <span>${esc(isTe ? m.te : m.en)}</span>
            </button>
          `).join("")}
        </div>
      </div>

      <label style="display:flex;align-items:center;gap:10px;font-size:15px;padding:8px 0">
        <input type="checkbox" id="ob-assisted" ${draft.assisted_by_technician ? "checked" : ""} style="width:22px;height:22px;accent-color:var(--primary)">
        <span>${isTe ? "టెక్నీషియన్ సహాయంతో నమోదు చేస్తున్నాము" : "Assisted registration by a technician / field officer"}</span>
      </label>

      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button type="submit" class="f-act-btn done" style="flex:1" ${saving ? "disabled" : ""}>
          ${saving ? (isTe ? "సేవ్ అవుతోంది..." : "Saving...") : (isTe ? "పొలం సేవ్ చేయండి" : "Save Field Profile")}
        </button>
        <button type="button" class="f-act-btn help" id="ob-cancel-btn">
          ${isTe ? "రద్దు" : "Cancel"}
        </button>
      </div>
    </form>
  `;
}
