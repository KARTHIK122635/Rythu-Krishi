/**
 * Browser Web Speech API wrapper with explicit capability detection,
 * microphone permission handling, Telugu voice availability checks,
 * and honest failure reporting (never fabricates success).
 */

export function speechSupportInfo() {
  const hasTts = typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
  const Recognition = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const voices = hasTts ? window.speechSynthesis.getVoices() : [];
  const hasTeluguVoice = voices.some(v => v.lang && v.lang.toLowerCase().startsWith("te"));
  const hasEnglishVoice = voices.some(v => v.lang && v.lang.toLowerCase().startsWith("en"));
  return {
    hasTts,
    hasStt: Boolean(Recognition),
    hasTeluguVoice,
    hasEnglishVoice,
    voicesCount: voices.length,
  };
}

export function speakText(text, lang = "te") {
  if (!text) {
    return { ok: false, reason: "empty_text", messageEn: "Nothing to read aloud.", messageTe: "చదవడానికి సమాచారం లేదు." };
  }
  if (typeof window === "undefined" || !("speechSynthesis" in window) || typeof SpeechSynthesisUtterance === "undefined") {
    return {
      ok: false,
      reason: "no_tts",
      messageEn: "Audio playback is not supported in this browser.",
      messageTe: "ఈ బ్రౌజర్‌లో వాయిస్ సదుపాయం లేదు.",
    };
  }
  try {
    const vs = window.speechSynthesis.getVoices();
    const wantTe = lang === "te";
    const voice = vs.find(v => v.lang && v.lang.toLowerCase().startsWith(wantTe ? "te" : "en-in"))
      || vs.find(v => v.lang && v.lang.toLowerCase().startsWith(wantTe ? "te" : "en"));

    if (wantTe && vs.length > 0 && !voice) {
      return {
        ok: false,
        reason: "no_telugu_voice",
        messageEn: "No Telugu speech voice is installed on this device (Bhashini Telugu voice is planned). Switch to English to listen, or read the Telugu card.",
        messageTe: "ఈ ఫోన్/బ్రౌజర్‌లో తెలుగు వాయిస్ లేదు (భాషిణి వాయిస్ తర్వాత జతచేస్తాము). వినడానికి ఇంగ్లీష్ మార్చండి లేదా స్క్రీన్ పై చదవండి.",
      };
    }

    const u = new SpeechSynthesisUtterance(text);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    } else {
      u.lang = wantTe ? "te-IN" : "en-IN";
    }
    u.rate = 0.94;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
    return {
      ok: true,
      noteEn: voice ? "" : "Using default device speech voice.",
      noteTe: voice ? "" : "డిఫాల్ట్ ఫోన్ వాయిస్ ఉపయోగిస్తున్నాము.",
    };
  } catch (err) {
    return {
      ok: false,
      reason: "tts_error",
      messageEn: "Voice playback failed on this device.",
      messageTe: "ఈ పరికరంలో వాయిస్ ప్లే చేయలేకపోయాము.",
    };
  }
}

export function startSpeechRecognition({ lang = "te", onStart, onResult, onError, onEnd }) {
  const Recognition = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  if (!Recognition) {
    onError && onError({
      code: "unsupported",
      messageEn: "Voice input is not supported in this browser. Please type your question or tap a quick question below.",
      messageTe: "ఈ బ్రౌజర్‌లో మైక్ వాయిస్ గుర్తింపు సదుపాయం లేదు. కింద ఉన్న ప్రశ్నను నొక్కండి లేదా టైప్ చేయండి.",
    });
    return null;
  }

  try {
    const rec = new Recognition();
    rec.lang = lang === "te" ? "te-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let resolved = false;

    rec.onstart = () => {
      onStart && onStart();
    };
    rec.onresult = event => {
      resolved = true;
      const transcript = event && event.results && event.results[0] && event.results[0][0]
        ? event.results[0][0].transcript
        : "";
      onResult && onResult(transcript);
    };
    rec.onerror = event => {
      resolved = true;
      const code = (event && event.error) || "unknown";
      if (code === "not-allowed" || code === "service-not-allowed") {
        onError && onError({
          code: "permission_denied",
          messageEn: "Microphone permission was denied. Allow microphone access or use the quick questions / text box below.",
          messageTe: "మైక్రోఫోన్ అనుమతి ఇవ్వలేదు. దయచేసి మైక్ అనుమతి ఇవ్వండి లేదా కింది ప్రశ్నలను నొక్కండి.",
        });
      } else if (code === "language-not-supported") {
        onError && onError({
          code: "lang_unsupported",
          messageEn: "Telugu speech recognition is not supported on this browser. Switch to English or tap a question below.",
          messageTe: "ఈ బ్రౌజర్‌లో తెలుగు మాట గుర్తింపు లేదు. దయచేసి కింది ప్రశ్నలను నొక్కండి లేదా టైప్ చేయండి.",
        });
      } else if (code === "no-speech") {
        onError && onError({
          code: "no_speech",
          messageEn: "No speech was detected. Please try speaking again or tap a question below.",
          messageTe: "మాట వినిపించలేదు. మళ్ళీ ప్రయత్నించండి లేదా కింది ప్రశ్నను నొక్కండి.",
        });
      } else {
        onError && onError({
          code,
          messageEn: `Speech input error (${code}). Please type your question or tap a preset below.`,
          messageTe: `వాయిస్ గుర్తింపులో లోపం (${code}). దయచేసి టైప్ చేయండి లేదా కింది ప్రశ్నను నొక్కండి.`,
        });
      }
    };
    rec.onend = () => {
      onEnd && onEnd(resolved);
    };
    rec.start();
    return rec;
  } catch (err) {
    onError && onError({
      code: "start_failed",
      messageEn: "Could not start microphone recognition. Use the quick questions or text box below.",
      messageTe: "మైక్ ప్రారంభించలేకపోయాము. కింది ప్రశ్నలను నొక్కండి లేదా టైప్ చేయండి.",
    });
    return null;
  }
}
