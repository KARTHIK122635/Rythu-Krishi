import { esc } from "../../utils/format.js";

export function statusBadgeHtml(tone, label) {
  return `<span class="km-badge ${esc(tone)}">${esc(label)}</span>`;
}

export function errorBannerHtml({ message, lang = "te", retryId = "retry-api-btn", tone = "warn" }) {
  if (!message) return "";
  const retryLabel = lang === "te" ? "మళ్ళీ ప్రయత్నించండి" : "Retry";
  return `
    <div class="km-banner ${esc(tone)}" role="alert">
      <span>${esc(message)}</span>
      <button type="button" class="btn" id="${esc(retryId)}">${retryLabel}</button>
    </div>
  `;
}
