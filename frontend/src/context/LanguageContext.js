const LANG_KEY = "km-lang";

export function loadSavedLang(fallback = "te") {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === "en" || v === "te" ? v : fallback;
  } catch (e) {
    return fallback;
  }
}

export function saveLang(lang) {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch (e) {}
}

export const STRINGS = {
  brandTitle: { en: "KISAN MITRA", te: "కిసాన్ మిత్ర" },
  brandSub: {
    en: "AI-Powered Soil & Water Intelligence for Small Farmers",
    te: "చిన్న రైతులకు నేల & నీటి మార్గదర్శి",
  },
  farmerOptionTitle: { en: "Farmer", te: "రైతు / Farmer" },
  farmerOptionSub: { en: "See my farm, water & fertiliser advice", te: "నా పొలాన్ని చూడండి" },
  adminOptionTitle: { en: "Admin / Technician", te: "Admin / Technician" },
  adminOptionSub: { en: "Open Technical Dashboard", te: "టెక్నికల్ డాష్‌బోర్డ్ తెరవండి" },
  navHome: { en: "Home", te: "హోమ్" },
  navField: { en: "My Field", te: "నా పొలం" },
  navAdvice: { en: "Advice", te: "సలహాలు" },
  navHistory: { en: "History", te: "చరిత్ర" },
  online: { en: "Online", te: "ఆన్‌లైన్" },
  offline: { en: "Offline", te: "ఆఫ్‌లైన్" },
  fieldStatusHeading: { en: "Your Field Condition", te: "మీ పొలం పరిస్థితి" },
  statusGood: { en: "Good", te: "బాగుంది" },
  statusAttention: { en: "Attention required", te: "జాగ్రత్త" },
  statusUrgent: { en: "Urgent", te: "అత్యవసరం" },
  statusUnavailable: { en: "Check sensor", te: "సెన్సార్ చూడండి" },
  btnListen: { en: "Listen", te: "వినండి" },
  btnReplay: { en: "Replay", te: "మళ్ళీ వినండి" },
  btnDone: { en: "Done", te: "చేశాను" },
  btnLater: { en: "Later", te: "తర్వాత చేస్తాను" },
  btnHelp: { en: "Need Help", te: "సహాయం కావాలి" },
  speakBtn: { en: "Speak", te: "మాట్లాడండి" },
  listening: { en: "Listening...", te: "వింటున్నాను..." },
  processing: { en: "Thinking...", te: "సమాధానం చూస్తున్నాను..." },
  lastUpdated: { en: "Last updated", te: "చివరిగా అప్‌డేట్" },
  retry: { en: "Retry", te: "మళ్ళీ ప్రయత్నించండి" },
  whyLabel: { en: "Why", te: "కారణం" },
};

export function pickText(pair, lang) {
  if (!pair) return "";
  return pair[lang] || pair.en || pair.te || "";
}
