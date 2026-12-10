import { STRINGS, pickText } from "../../context/LanguageContext.js";
import { esc } from "../../utils/format.js";

export const VOICE_PRESET_QUESTIONS = [
  { id: "water", te: "నా పొలానికి నీరు పెట్టాలా?", en: "Should I water my field?" },
  { id: "rain", te: "వర్షం వస్తుందా?", en: "Will it rain?" },
  { id: "fert", te: "ఎరువు ఎప్పుడు వేయాలి?", en: "When should I apply fertiliser?" },
  { id: "status", te: "నా పంట పరిస్థితి ఎలా ఉంది?", en: "How is my crop doing?" },
];

export function renderVoiceAssistant({ lang, voiceState }) {
  const isTe = lang === "te";
  const listening = voiceState.status === "listening";
  const thinking = voiceState.status === "thinking";
  const micLabel = listening
    ? pickText(STRINGS.listening, lang)
    : thinking
      ? pickText(STRINGS.processing, lang)
      : (isTe ? "మాట్లాడండి · Speak" : "Speak");

  const ans = voiceState.lastAnswer;
  const answerText = ans ? (isTe ? ans.answer_te : ans.answer_en) : "";
  const noteText = ans && ans.provenance_note ? (isTe ? ans.provenance_note.te : ans.provenance_note.en) : "";
  const warnText = typeof voiceState.warning === "string"
    ? voiceState.warning
    : (voiceState.warning ? (isTe ? voiceState.warning.te : voiceState.warning.en) : "");

  return `
    <section class="f-voice-card" aria-label="${isTe ? "వాయిస్ సహాయకుడు" : "Voice Assistant"}">
      <div class="f-voice-top">
        <div>
          <h3 style="font-size:20px;color:#fff;margin:0">${isTe ? "కిసాన్ మిత్రను అడగండి" : "Ask Kisan Mitra"}</h3>
          <p style="margin:2px 0 0;font-size:14px;opacity:.9">
            ${isTe ? "మాట్లాడండి లేదా కింది ప్రశ్నను నొక్కండి" : "Tap Speak or choose a quick question"}
          </p>
        </div>
        <button type="button" class="f-mic-btn ${listening ? "listening" : ""}" id="f-mic-btn" ${thinking ? "disabled" : ""}>
          <span aria-hidden="true">${listening ? "🔴" : "🎙️"}</span>
          <span>${esc(micLabel)}</span>
        </button>
      </div>

      <div class="f-voice-chips" role="group" aria-label="${isTe ? "సాధారణ ప్రశ్నలు" : "Quick questions"}">
        ${VOICE_PRESET_QUESTIONS.map(q => `
          <button type="button" class="f-q-chip" data-voice-q="${esc(isTe ? q.te : q.en)}">
            ${esc(isTe ? q.te : q.en)}
          </button>
        `).join("")}
      </div>

      <form class="f-voice-input-row" id="f-voice-form">
        <label class="sr-only" for="f-voice-input">${isTe ? "మీ ప్రశ్న టైప్ చేయండి" : "Type your question"}</label>
        <input id="f-voice-input" type="text" value="${esc(voiceState.transcript || "")}" placeholder="${isTe ? "ఇక్కడ ప్రశ్న టైప్ చేయండి..." : "Type your question here..."}">
        <button type="submit">${isTe ? "అడుగు" : "Ask"}</button>
      </form>

      ${warnText ? `
        <div class="f-safety-box" role="status">
          ${esc(warnText)}
        </div>
      ` : ""}

      ${ans ? `
        <div class="f-voice-answer" role="region" aria-live="polite">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <strong style="color:var(--primary);font-size:14.5px">
              ${isTe ? "సమాధానం" : "Answer"}
            </strong>
            <button type="button" class="btn" id="f-voice-replay" style="min-height:40px">
              🔊 ${pickText(STRINGS.btnReplay, lang)}
            </button>
          </div>
          <p class="te">${esc(answerText)}</p>
          ${noteText ? `<p style="font-size:13px;color:var(--muted)">${esc(noteText)}</p>` : ""}
        </div>
      ` : ""}
    </section>
  `;
}
