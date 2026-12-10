import { STRINGS, pickText } from "../../context/LanguageContext.js";
import { esc } from "../../utils/format.js";

export function renderActionButtons({ lang, code, lastActionState, canAct = true }) {
  const doneRaw = lastActionState && lastActionState[code];
  const doneInfo = typeof doneRaw === "string" ? doneRaw : (doneRaw ? (doneRaw[lang] || doneRaw.en || doneRaw.te) : "");
  return `
    <div class="f-actions-grid" role="group" aria-label="${lang === "te" ? "చర్య బటన్లు" : "Action buttons"}">
      <button type="button" class="f-act-btn listen" id="f-act-listen">
        <span aria-hidden="true">🔊</span>
        <span>${pickText(STRINGS.btnListen, lang)}</span>
      </button>
      <button type="button" class="f-act-btn done" data-f-feedback="done" ${!canAct ? "disabled" : ""}>
        <span aria-hidden="true">✓</span>
        <span>${pickText(STRINGS.btnDone, lang)}</span>
      </button>
      <button type="button" class="f-act-btn later" data-f-feedback="later" ${!canAct ? "disabled" : ""}>
        <span aria-hidden="true">🕒</span>
        <span>${pickText(STRINGS.btnLater, lang)}</span>
      </button>
      <button type="button" class="f-act-btn help" data-f-feedback="help">
        <span aria-hidden="true">🤝</span>
        <span>${pickText(STRINGS.btnHelp, lang)}</span>
      </button>
    </div>
    ${doneInfo ? `<div class="f-safety-box" style="background:var(--good-bg);color:var(--good);border-color:rgba(36,107,57,0.25)">
      ${esc(doneInfo)}
    </div>` : ""}
  `;
}
