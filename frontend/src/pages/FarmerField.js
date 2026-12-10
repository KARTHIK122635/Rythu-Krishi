import { CROP_ICONS, IRRIGATION_METHODS, STAGE_LABELS, esc } from "../utils/format.js";
import { renderFarmerOnboarding } from "../components/farmer/FarmerOnboarding.js";

export function renderFarmerField({
  lang,
  farmers,
  activeFarmer,
  crops,
  showOnboarding,
  onboardingDraft,
  savingProfile,
  profileError,
}) {
  const isTe = lang === "te";

  if (showOnboarding) {
    return renderFarmerOnboarding({
      lang,
      crops,
      draft: onboardingDraft,
      saving: savingProfile,
      error: profileError,
    });
  }

  const cropObj = crops[activeFarmer.crop] || { name_en: activeFarmer.crop, name_te: activeFarmer.crop, season_days: 120 };
  const stageObj = STAGE_LABELS[activeFarmer.stage] || STAGE_LABELS.development;
  const irr = IRRIGATION_METHODS.find(m => m.id === activeFarmer.irrigation_method) || IRRIGATION_METHODS[0];

  return `
    <section class="f-card">
      <div class="f-card-head">
        <h3><span>${CROP_ICONS[activeFarmer.crop] || "🌾"}</span> ${isTe ? "నా పొలం వివరాలు" : "Selected Field"}</h3>
        ${activeFarmer.is_demo
          ? `<span class="km-badge warn">${isTe ? "DEMO · నమూనా" : "DEMO"}</span>`
          : `<span class="km-badge info">${activeFarmer.node_id ? `Node ${esc(activeFarmer.node_id)}` : (isTe ? "సెన్సార్ లేదు" : "No Sensor")}</span>`}
      </div>
      <div class="f-card-val">${esc(isTe ? (activeFarmer.field_name_te || activeFarmer.field_name) : activeFarmer.field_name)}</div>
      <p class="f-card-copy">
        ${isTe ? "రైతు" : "Farmer"}: <strong>${esc(isTe ? (activeFarmer.name_te || activeFarmer.name) : activeFarmer.name)}</strong> ·
        ${isTe ? "గ్రామం" : "Village"}: ${esc(isTe ? (activeFarmer.village_te || activeFarmer.village) : activeFarmer.village)}
      </p>
      <p class="f-card-copy">
        ${isTe ? "పంట" : "Crop"}: <strong>${esc(isTe ? cropObj.name_te : cropObj.name_en)}</strong> (${esc(isTe ? stageObj.te : stageObj.en)}, ${isTe ? "రోజు" : "Day"} ${activeFarmer.day_of_season || 40}/${cropObj.season_days}) ·
        ${activeFarmer.area_acres} ${isTe ? "ఎకరాలు" : "acres"} ·
        ${irr.icon} ${esc(isTe ? irr.te : irr.en)}
      </p>
      ${!activeFarmer.is_demo && activeFarmer.sensor_mode === "none" ? `
        <div class="f-safety-box">
          ${isTe
            ? "ఈ పొలానికి లైవ్ సెన్సార్ నోడ్ జతచేయలేదు. అందుకే తప్పుడు నమూనా సంఖ్యలతో నీరు/ఎరువు మోతాదు చూపించము. వాతావరణ సమాచారం కోసం హోమ్ చూడండి లేదా టెక్నీషియన్ సహాయంతో సెన్సార్ కలపండి."
            : "No live sensor node is attached to this registered field, so simulated readings are NOT substituted as real farm advice. Contact a technician to pair a node, or select the Demo field to explore simulated scenarios."}
        </div>
      ` : ""}
    </section>

    <section class="f-card">
      <div class="f-card-head">
        <h3>${isTe ? "నమోదైన పొలాలు" : "Registered Fields"}</h3>
        <button type="button" class="f-act-btn done" id="f-open-onboard" style="min-height:44px;padding:8px 14px;font-size:14.5px">
          + ${isTe ? "కొత్త పొలం నమోదు" : "Add Field"}
        </button>
      </div>
      <div class="f-field-list">
        ${farmers.map(f => {
          const fc = crops[f.crop] || { name_en: f.crop, name_te: f.crop };
          const active = f.id === activeFarmer.id;
          return `
            <button type="button" class="f-field-item" data-select-farmer="${esc(f.id)}" aria-current="${active ? "true" : "false"}">
              <div>
                <div style="font-weight:700;font-size:17px">${CROP_ICONS[f.crop] || "🌱"} ${esc(isTe ? (f.field_name_te || f.field_name) : f.field_name)}</div>
                <div style="font-size:14px;color:var(--muted)">
                  ${esc(isTe ? (f.name_te || f.name) : f.name)} · ${esc(isTe ? fc.name_te : fc.name_en)} · ${f.area_acres} ${isTe ? "ఎకరాలు" : "ac"}
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center">
                ${f.is_demo ? `<span class="km-badge warn">DEMO</span>` : `<span class="km-badge good">${isTe ? "నమోదైంది" : "Registered"}</span>`}
              </div>
            </button>
          `;
        }).join("")}
      </div>
    </section>
  `;
}
