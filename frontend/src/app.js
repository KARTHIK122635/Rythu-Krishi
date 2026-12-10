import { loadSavedLang, saveLang } from "./context/LanguageContext.js";
import { createModeState, saveUserMode } from "./context/UserModeContext.js";
import {
  getAdminConfig,
  getAdminLogs,
  getCrops,
  getNodes,
  getSystemStatus,
  postIngestSample,
  updateAdminConfig,
  verifyAdminPasscode,
} from "./services/api.js";
import {
  askFarmerAssistant,
  createFarmerProfile,
  deleteFarmerProfile,
  fetchFarmerAdvice,
  fetchFarmers,
  fetchFeedbackList,
  fetchHistory,
  getCachedFarmerAdvice,
  getCachedFarmers,
  submitFeedback,
} from "./services/farmer.js";
import {
  applyImdForecast,
  fetchImdClasses,
  fetchLiveWeather,
  getCachedWeather,
} from "./services/weather.js";
import { speakText, startSpeechRecognition } from "./services/voice.js";
import { renderWelcomeGate } from "./components/common/WelcomeGate.js";
import { renderFarmerShell } from "./components/farmer/FarmerShell.js";
import { renderAdminShell } from "./components/admin/AdminShell.js";
import { renderFarmerHome } from "./pages/FarmerHome.js";
import { renderFarmerField } from "./pages/FarmerField.js";
import { renderFarmerAdvice } from "./pages/FarmerAdvice.js";
import { renderFarmerHistory } from "./pages/FarmerHistory.js";
import { renderAdminDashboard } from "./pages/AdminDashboard.js";
import { renderSensorMonitoringPage } from "./pages/SensorMonitoringPage.js";
import { renderWeatherMonitoringPage } from "./pages/WeatherMonitoringPage.js";
import { renderSystemHealthPage } from "./pages/SystemHealthPage.js";
import {
  SCENARIOS,
  STAGE_KEYS,
  bandFor,
  buildPacketLine,
  clockAt,
  isWeatherLive,
  probeReadings,
  seedHistory,
  stageIdx,
  weatherForRequest,
} from "./utils/simulation.js";
import { ACRE_M2, HA_PER_ACRE } from "./utils/simulation.js";

const now0 = new Date();
now0.setHours(10, 0, 0, 0);

const FALLBACK_FARMER = {
  id: "demo-ramaiah",
  name: "Ramaiah",
  name_te: "రామయ్య",
  village: "Chandragiri",
  village_te: "చంద్రగిరి",
  location: "tirupati",
  language: "te",
  field_name: "Main Paddy Plot (Demo)",
  field_name_te: "వరి పొలం (నమూనా)",
  crop: "paddy",
  area_acres: 0.5,
  sowing_date: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10),
  irrigation_method: "flood",
  pump_lpm: 540,
  node_id: "KM-01",
  sensor_mode: "simulated",
  is_demo: true,
  day_of_season: 40,
  stage: "development",
};

const state = {
  ...createModeState(),
  lang: loadSavedLang("te"),
  theme: (() => { try { return localStorage.getItem("km-theme") || "light"; } catch (e) { return "light"; } })(),
  online: typeof navigator !== "undefined" ? navigator.onLine !== false : true,
  crops: {},
  imdClasses: [],
  farmers: [FALLBACK_FARMER],
  activeFarmerId: "demo-ramaiah",
  activeScenario: "dry",
  sensorSimMode: "simulated", // simulated | missing | stale
  sim: {
    crop: "paddy",
    day: 40,
    area: 0.5,
    flow: 9,
    t: 0,
    startDate: now0,
    theta: 33.8,
    N: 305,
    P: 23,
    K: 180,
    tmax: 35,
    fault: false,
    rain: null,
    hist: [],
    feed: [],
    bat: 3.98,
    running: false,
    speed: 1,
    wx: { mode: "sim", ui: "sim", live: null, loc: "tirupati", prov: "auto", syncTimer: null, err: null },
    saved: { w: 0, u: 0 },
  },
  lastAdvice: null,
  loadingAdvice: false,
  isCached: false,
  cachedAt: null,
  apiError: null,
  toastMsg: "",
  toastTimer: null,
  feedbackStatus: {},
  historyData: { recommendations: [], feedback: [] },
  feedbackData: { items: [], counts: { total: 0, done: 0, later: 0, skip: 0, help: 0 } },
  nodes: [],
  systemStatus: null,
  logs: [],
  adminConfig: null,
  authError: "",
  showOnboarding: false,
  savingProfile: false,
  profileError: "",
  onboardingDraft: {
    name: "",
    village: "",
    location: "tirupati",
    language: "te",
    field_name: "",
    crop: "paddy",
    area_acres: 1,
    sowing_date: new Date().toISOString().slice(0, 10),
    irrigation_method: "flood",
    assisted_by_technician: false,
  },
  voiceState: {
    status: "idle",
    transcript: "",
    lastAnswer: null,
    warning: "",
  },
};

let seq = 0;
let simTimer = null;

function activeFarmer() {
  return state.farmers.find(f => f.id === state.activeFarmerId) || state.farmers[0] || FALLBACK_FARMER;
}

function showToast(msg) {
  state.toastMsg = msg;
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    state.toastMsg = "";
    render();
  }, 4200);
  render();
}

function applyThemeAttributes() {
  const root = document.documentElement;
  root.setAttribute("data-mode", state.mode);
  root.setAttribute("lang", state.lang);
  if (state.mode === "admin" && state.theme === "dark") {
    root.setAttribute("data-theme", "dark");
  } else {
    root.removeAttribute("data-theme");
  }
}

function applyScenario(id, shouldRefresh = true) {
  if (!state.crops[state.sim.crop]) return;
  state.activeScenario = id;
  const sc = SCENARIOS.find(s => s.id === id) || SCENARIOS[1];
  const v = sc.f(bandFor(state.crops, state.sim.crop, state.sim.day));
  Object.assign(state.sim, { theta: v.theta, N: v.N, P: v.P, K: v.K, tmax: v.tmax, fault: v.fault });
  state.sim.rain = v.rain ? { at: state.sim.t + v.rain.rel, mm: v.rain.mm, dur: v.rain.dur } : null;
  seedHistory(state.sim);
  state.feedbackStatus = {};
  if (shouldRefresh) refreshAdvice(false);
}

function buildAdvicePayload(recordHistory = false) {
  const f = activeFarmer();
  const isFarmerMode = state.mode === "farmer";
  const crop = isFarmerMode ? f.crop : state.sim.crop;
  const stage = isFarmerMode
    ? (f.stage || STAGE_KEYS[stageIdx(state.crops, crop, f.day_of_season || 40)])
    : STAGE_KEYS[stageIdx(state.crops, crop, state.sim.day)];
  const area = isFarmerMode ? (f.area_acres || 1) : state.sim.area;
  const pumpLpm = isFarmerMode ? (f.pump_lpm || 540) : state.sim.flow * 60;

  let sensorSource = state.sensorSimMode;
  if (isFarmerMode) {
    if (f.sensor_mode === "none") sensorSource = "missing";
    else if (f.sensor_mode === "real") sensorSource = "real";
    else sensorSource = state.sensorSimMode; // demo profile uses simulated or admin-tested missing/stale
  }

  return {
    farmer_id: f.id,
    field: {
      crop,
      stage,
      area_acres: area,
      pump_lpm: pumpLpm,
      latitude: 13.63,
      irrigation_efficiency: 0.75,
    },
    sensor_source: sensorSource,
    node_id: f.node_id || null,
    probes: probeReadings(state.sim),
    npk: { N: state.sim.N, P: state.sim.P, K: state.sim.K },
    weather: weatherForRequest(state.sim),
    record_history: recordHistory,
  };
}

async function refreshAdvice(recordHistory = false) {
  const my = ++seq;
  state.loadingAdvice = true;
  if (!state.lastAdvice) render();
  const f = activeFarmer();
  try {
    const res = await fetchFarmerAdvice(buildAdvicePayload(recordHistory), f.id);
    if (my !== seq) return;
    state.lastAdvice = res;
    state.loadingAdvice = false;
    state.isCached = false;
    state.cachedAt = null;
    state.apiError = null;
    state.online = typeof navigator !== "undefined" ? navigator.onLine !== false : true;
    render();
  } catch (err) {
    if (my !== seq) return;
    state.loadingAdvice = false;
    state.apiError = err.message || "Network error";
    const cached = getCachedFarmerAdvice(f.id);
    if (cached && cached.data) {
      state.lastAdvice = cached.data;
      state.isCached = true;
      state.cachedAt = cached.savedAt;
    }
    render();
  }
}

async function refreshAdminTelemetry() {
  try {
    const [nodesRes, fbRes, histRes, sysRes, logsRes, cfgRes] = await Promise.all([
      getNodes().catch(() => ({ nodes: [] })),
      fetchFeedbackList().catch(() => ({ items: [], counts: { total: 0, done: 0, later: 0, skip: 0, help: 0 } })),
      fetchHistory().catch(() => ({ recommendations: [], feedback: [] })),
      getSystemStatus().catch(() => null),
      getAdminLogs().catch(() => ({ logs: [] })),
      getAdminConfig().catch(() => null),
    ]);
    state.nodes = nodesRes.nodes || [];
    state.feedbackData = fbRes;
    state.historyData = histRes;
    state.systemStatus = sysRes;
    state.logs = logsRes.logs || [];
    state.adminConfig = cfgRes ? cfgRes.config : null;
    render();
  } catch (e) {
    // Graceful fallback if standalone shim doesn't support some diagnostics
  }
}

async function loadFarmerHistory() {
  const f = activeFarmer();
  try {
    state.historyData = await fetchHistory(f.id);
    render();
  } catch (e) {
    // Keep existing / cached history
  }
}

function scheduleSim() {
  clearInterval(simTimer);
  if (state.sim.running && state.mode === "admin") {
    simTimer = setInterval(tickSim, 2000 / state.sim.speed);
  }
}

function tickSim() {
  if (!state.lastAdvice || !state.lastAdvice.decision || state.mode !== "admin") return;
  const traj = (state.lastAdvice.decision.irrigation && state.lastAdvice.decision.irrigation.trajectory) || [];
  state.sim.hist.push({ t: state.sim.t, v: state.sim.theta });
  state.sim.t += 1;
  if (traj.length > 1) state.sim.theta = traj[1].moisture;
  state.sim.N = Math.max(100, state.sim.N - 0.4);
  state.sim.P = Math.max(2, state.sim.P - 0.03);
  state.sim.K = Math.max(40, state.sim.K - 0.12);
  const hod = clockAt(state.sim, state.sim.t).getHours();
  state.sim.bat = Math.max(3.3, Math.min(4.15, state.sim.bat + (hod >= 7 && hod < 18 ? 0.012 : -0.006)));
  if (state.sim.t % 24 === 0 && state.crops[state.sim.crop]) {
    state.sim.day = Math.min(state.crops[state.sim.crop].season_days, state.sim.day + 1);
  }
  if (state.sim.rain && state.sim.t >= state.sim.rain.at + state.sim.rain.dur) state.sim.rain = null;
  state.sim.hist = state.sim.hist.filter(p => p.t >= state.sim.t - 30);
  state.sim.feed.push(buildPacketLine(state.sim));
  refreshAdvice(false);
}

async function syncLiveWeather() {
  const w = state.sim.wx;
  w.err = null;
  try {
    const data = await fetchLiveWeather(w.loc, w.prov);
    w.live = data;
    w.mode = "live";
    w.ui = "live";
    state.sim.startDate = new Date(data.start);
    state.sim.t = 0;
    seedHistory(state.sim);
    state.sim.running = false;
    scheduleSim();
    clearInterval(w.syncTimer);
    w.syncTimer = setInterval(syncLiveWeather, 15 * 60e3);
  } catch (err) {
    const cached = getCachedWeather(w.loc);
    if (cached && cached.data && !w.live) {
      w.live = cached.data;
      w.mode = "live";
      w.ui = "live";
      w.err = `Live sync failed (${err.message}); showing cached weather.`;
    } else if (!w.live) {
      w.mode = "sim";
      w.ui = "sim";
      w.err = `Live forecast unavailable (${err.message}). Using simulated weather.`;
    } else {
      w.err = `Re-sync failed (${err.message}); keeping previous forecast.`;
    }
  }
  refreshAdvice(false);
}

function useSimulatedWeather() {
  const w = state.sim.wx;
  w.mode = "sim";
  w.ui = "sim";
  w.live = null;
  w.err = null;
  clearInterval(w.syncTimer);
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  state.sim.startDate = d;
  state.sim.t = 0;
  seedHistory(state.sim);
  applyScenario(state.activeScenario, true);
}

async function handleVoiceAsk(questionText) {
  const q = (questionText || "").trim();
  if (!q) return;
  state.voiceState.transcript = q;
  state.voiceState.status = "thinking";
  state.voiceState.warning = "";
  render();

  const f = activeFarmer();
  try {
    const ans = await askFarmerAssistant({
      question: q,
      lang: state.lang,
      crop: f.crop,
      decision: state.lastAdvice ? state.lastAdvice.decision : null,
      advice: state.lastAdvice ? state.lastAdvice.advice : null,
      provenance: state.lastAdvice ? state.lastAdvice.provenance : null,
    });
    state.voiceState.status = "idle";
    state.voiceState.lastAnswer = ans;
    render();
    const spoken = state.lang === "te" ? ans.answer_te : ans.answer_en;
    const tts = speakText(spoken, state.lang);
    if (!tts.ok) {
      state.voiceState.warning = { te: tts.messageTe, en: tts.messageEn };
      render();
    }
  } catch (err) {
    state.voiceState.status = "idle";
    state.voiceState.warning = {
      te: `సమాధానం పొందడంలో సమస్య: ${err.message}`,
      en: `Could not process question: ${err.message}`,
    };
    render();
  }
}

async function handleFarmerFeedback(resp) {
  const D = state.lastAdvice;
  const f = activeFarmer();
  const adv = (D && D.advice) || { code: "no_data", en: { title: "Advice" }, te: { title: "సలహా" } };
  const code = adv.code || "no_data";
  const isTe = state.lang === "te";
  const title = isTe ? (adv.te && adv.te.title) : (adv.en && adv.en.title);

  try {
    await submitFeedback({
      scenario_id: f.is_demo ? state.activeScenario : null,
      advice_code: code,
      response: resp,
      farmer_id: f.id,
      field_name: f.field_name,
      action_title: title,
      is_demo: Boolean(D && D.provenance && D.provenance.is_demo),
    });
    if (resp === "done") {
      state.feedbackStatus[code] = {
        te: "నమోదైంది (స్వయం నివేదిక — ధృవీకరించిన ఫలితం కాదు)",
        en: "Logged as done (self-reported only)",
      };
      showToast({ te: "మీరు చేసినట్లు నమోదు చేసాము.", en: "Logged as done (self-reported)." });
    } else if (resp === "later") {
      state.feedbackStatus[code] = { te: "తర్వాత చేస్తారని నమోదైంది.", en: "Saved for later." };
      showToast({ te: "సరే, తర్వాత గుర్తు చేస్తాము.", en: "Saved for later." });
    } else if (resp === "help") {
      state.feedbackStatus[code] = {
        te: "సహాయం అభ్యర్థన నమోదైంది. మీ సమీప RBK / KVK వ్యవసాయ అధికారిని సంప్రదించండి.",
        en: "Help request logged. Please contact your RBK / KVK agricultural officer.",
      };
      showToast({ te: "సహాయం అభ్యర్థన నమోదైంది.", en: "Help request logged." });
    }
    loadFarmerHistory();
  } catch (err) {
    showToast({ te: `నమోదు కాలేదు: ${err.message}`, en: `Failed to log feedback: ${err.message}` });
  }
}

function render() {
  applyThemeAttributes();
  const root = document.getElementById("app");
  if (!root) return;

  if (state.mode === "welcome") {
    root.innerHTML = renderWelcomeGate({ lang: state.lang });
    bindEvents();
    return;
  }

  if (state.mode === "farmer") {
    const f = activeFarmer();
    let contentHtml = "";
    if (state.farmerTab === "home") {
      contentHtml = renderFarmerHome({
        lang: state.lang,
        farmer: f,
        crops: state.crops,
        adviceRes: state.lastAdvice,
        loading: state.loadingAdvice,
        apiError: state.apiError,
        isCached: state.isCached,
        cachedAt: state.cachedAt,
        voiceState: state.voiceState,
        feedbackStatus: state.feedbackStatus,
      });
    } else if (state.farmerTab === "field") {
      contentHtml = renderFarmerField({
        lang: state.lang,
        farmers: state.farmers,
        activeFarmer: f,
        crops: state.crops,
        showOnboarding: state.showOnboarding,
        onboardingDraft: state.onboardingDraft,
        savingProfile: state.savingProfile,
        profileError: state.profileError,
      });
    } else if (state.farmerTab === "advice") {
      contentHtml = renderFarmerAdvice({
        lang: state.lang,
        adviceRes: state.lastAdvice,
        isCached: state.isCached,
        cachedAt: state.cachedAt,
        voiceState: state.voiceState,
        feedbackStatus: state.feedbackStatus,
      });
    } else {
      const cached = getCachedFarmerAdvice(f.id);
      contentHtml = renderFarmerHistory({
        lang: state.lang,
        historyData: state.historyData,
        cachedAdvice: cached && cached.data,
        cachedAt: cached && cached.savedAt,
      });
    }

    root.innerHTML = renderFarmerShell({
      lang: state.lang,
      farmer: f,
      activeTab: state.farmerTab,
      online: state.online && !state.apiError,
      isDemo: Boolean(f.is_demo || (state.lastAdvice && state.lastAdvice.provenance && state.lastAdvice.provenance.is_demo)),
      toastMsg: state.toastMsg,
      contentHtml,
    });
    bindEvents();
    return;
  }

  // Admin Mode
  let adminHtml = "";
  if (state.adminTab === "overview") {
    adminHtml = renderAdminDashboard({
      D: state.lastAdvice,
      sim: state.sim,
      crops: state.crops,
      farmers: state.farmers,
      nodes: state.nodes,
      feedbackData: state.feedbackData,
      sensorSimMode: state.sensorSimMode,
    });
  } else if (state.adminTab === "sensors") {
    adminHtml = renderSensorMonitoringPage({
      D: state.lastAdvice,
      sim: state.sim,
      crops: state.crops,
      nodes: state.nodes,
      sensorSimMode: state.sensorSimMode,
    });
  } else if (state.adminTab === "weather") {
    adminHtml = renderWeatherMonitoringPage({
      sim: state.sim,
      imdClasses: state.imdClasses,
    });
  } else {
    adminHtml = renderSystemHealthPage({
      farmers: state.farmers,
      feedbackData: state.feedbackData,
      historyData: state.historyData,
      systemStatus: state.systemStatus,
      logs: state.logs,
      adminConfig: state.adminConfig,
      adminAuthorised: state.adminAuthorised,
      authError: state.authError,
    });
  }

  root.innerHTML = renderAdminShell({
    activeTab: state.adminTab,
    sim: state.sim,
    activeScenario: state.activeScenario,
    theme: state.theme,
    adminAuthorised: state.adminAuthorised,
    apiError: state.apiError,
    contentHtml: adminHtml,
  });
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-pick-lang]").forEach(b => {
    b.onclick = () => {
      state.lang = b.dataset.pickLang;
      saveLang(state.lang);
      render();
    };
  });

  const enterFarmer = document.getElementById("enter-farmer-btn");
  if (enterFarmer) {
    enterFarmer.onclick = () => {
      state.mode = "farmer";
      state.farmerTab = "home";
      if (!localStorage.getItem("km-lang")) state.lang = "te";
      saveUserMode("farmer");
      scheduleSim();
      refreshAdvice(false);
    };
  }

  const enterAdmin = document.getElementById("enter-admin-btn");
  if (enterAdmin) {
    enterAdmin.onclick = () => {
      state.mode = "admin";
      state.adminTab = "overview";
      state.lang = "en";
      saveUserMode("admin");
      state.sim.running = true;
      scheduleSim();
      refreshAdvice(false);
      refreshAdminTelemetry();
    };
  }

  const switchMode = document.getElementById("switch-mode-btn");
  if (switchMode) {
    switchMode.onclick = () => {
      state.mode = "welcome";
      scheduleSim();
      render();
    };
  }

  const toFarmer = document.getElementById("admin-to-farmer-btn");
  if (toFarmer) {
    toFarmer.onclick = () => {
      state.mode = "farmer";
      state.farmerTab = "home";
      state.lang = loadSavedLang("te");
      scheduleSim();
      refreshAdvice(false);
    };
  }

  const retryBtn = document.getElementById("retry-api-btn");
  if (retryBtn) retryBtn.onclick = () => refreshAdvice(false);

  const fRefresh = document.getElementById("f-refresh-btn");
  if (fRefresh) fRefresh.onclick = () => refreshAdvice(true);

  document.querySelectorAll("[data-farmer-tab]").forEach(b => {
    b.onclick = () => {
      state.farmerTab = b.dataset.farmerTab;
      state.showOnboarding = false;
      if (state.farmerTab === "history") loadFarmerHistory();
      render();
    };
  });

  // Farmer action buttons
  const listenBtn = document.getElementById("f-act-listen");
  if (listenBtn && state.lastAdvice) {
    listenBtn.onclick = () => {
      const adv = state.lastAdvice.advice;
      const obj = state.lang === "te" ? adv.te : adv.en;
      const tts = speakText(`${obj.title}. ${obj.text}. ${obj.why}`, state.lang);
      if (!tts.ok) showToast({ te: tts.messageTe, en: tts.messageEn });
    };
  }

  document.querySelectorAll("[data-speak-msg]").forEach(b => {
    b.onclick = () => {
      const idx = Number(b.dataset.speakMsg);
      const m = state.lastAdvice && state.lastAdvice.advice && state.lastAdvice.advice.messages[idx];
      if (!m) return;
      const obj = state.lang === "te" ? m.te : m.en;
      const tts = speakText(`${obj.text} ${obj.why}`, state.lang);
      if (!tts.ok) showToast({ te: tts.messageTe, en: tts.messageEn });
    };
  });

  document.querySelectorAll("[data-f-feedback]").forEach(b => {
    b.onclick = () => handleFarmerFeedback(b.dataset.fFeedback);
  });

  // Voice assistant
  const micBtn = document.getElementById("f-mic-btn");
  if (micBtn) {
    micBtn.onclick = () => {
      startSpeechRecognition({
        lang: state.lang,
        onStart: () => {
          state.voiceState.status = "listening";
          state.voiceState.warning = "";
          render();
        },
        onResult: transcript => {
          if (transcript) handleVoiceAsk(transcript);
          else {
            state.voiceState.status = "idle";
            render();
          }
        },
        onError: err => {
          state.voiceState.status = "idle";
          state.voiceState.warning = { te: err.messageTe, en: err.messageEn };
          render();
        },
        onEnd: resolved => {
          if (!resolved && state.voiceState.status === "listening") {
            state.voiceState.status = "idle";
            render();
          }
        },
      });
    };
  }

  document.querySelectorAll("[data-voice-q]").forEach(b => {
    b.onclick = () => handleVoiceAsk(b.dataset.voiceQ);
  });

  const voiceForm = document.getElementById("f-voice-form");
  const voiceInput = document.getElementById("f-voice-input");
  if (voiceInput) {
    voiceInput.oninput = () => { state.voiceState.transcript = voiceInput.value; };
  }
  if (voiceForm) {
    voiceForm.onsubmit = e => {
      e.preventDefault();
      handleVoiceAsk(state.voiceState.transcript);
    };
  }

  const replayBtn = document.getElementById("f-voice-replay");
  if (replayBtn && state.voiceState.lastAnswer) {
    replayBtn.onclick = () => {
      const a = state.voiceState.lastAnswer;
      const tts = speakText(state.lang === "te" ? a.answer_te : a.answer_en, state.lang);
      if (!tts.ok) {
        state.voiceState.warning = { te: tts.messageTe, en: tts.messageEn };
        render();
      }
    };
  }

  // Farmer Field & Onboarding
  document.querySelectorAll("[data-select-farmer]").forEach(b => {
    b.onclick = () => {
      state.activeFarmerId = b.dataset.selectFarmer;
      state.farmerTab = "home";
      refreshAdvice(false);
    };
  });

  const openOnboard = document.getElementById("f-open-onboard");
  if (openOnboard) {
    openOnboard.onclick = () => {
      state.showOnboarding = true;
      state.profileError = "";
      render();
    };
  }

  const obCancel = document.getElementById("ob-cancel-btn");
  if (obCancel) {
    obCancel.onclick = () => {
      state.showOnboarding = false;
      render();
    };
  }

  document.querySelectorAll("[data-ob-lang]").forEach(b => {
    b.onclick = () => { state.onboardingDraft.language = b.dataset.obLang; render(); };
  });
  document.querySelectorAll("[data-ob-crop]").forEach(b => {
    b.onclick = () => { state.onboardingDraft.crop = b.dataset.obCrop; render(); };
  });
  document.querySelectorAll("[data-ob-size]").forEach(b => {
    b.onclick = () => { state.onboardingDraft.area_acres = Number(b.dataset.obSize); render(); };
  });
  document.querySelectorAll("[data-ob-irr]").forEach(b => {
    b.onclick = () => { state.onboardingDraft.irrigation_method = b.dataset.obIrr; render(); };
  });

  const obForm = document.getElementById("f-onboard-form");
  if (obForm) {
    const syncDraft = () => {
      state.onboardingDraft.name = document.getElementById("ob-name").value;
      state.onboardingDraft.village = document.getElementById("ob-village").value;
      state.onboardingDraft.location = document.getElementById("ob-location").value;
      state.onboardingDraft.field_name = document.getElementById("ob-field").value;
      state.onboardingDraft.area_acres = Number(document.getElementById("ob-area").value) || 1;
      state.onboardingDraft.sowing_date = document.getElementById("ob-sowing").value;
      state.onboardingDraft.assisted_by_technician = document.getElementById("ob-assisted").checked;
    };
    ["ob-name", "ob-village", "ob-location", "ob-field", "ob-area", "ob-sowing", "ob-assisted"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.oninput = syncDraft;
    });
    obForm.onsubmit = async e => {
      e.preventDefault();
      syncDraft();
      state.savingProfile = true;
      state.profileError = "";
      render();
      try {
        const res = await createFarmerProfile({
          ...state.onboardingDraft,
          pump_lpm: 540,
          sensor_mode: "none",
        });
        state.farmers = await fetchFarmers().catch(() => [...state.farmers, res.farmer]);
        state.activeFarmerId = res.farmer.id;
        state.savingProfile = false;
        state.showOnboarding = false;
        state.farmerTab = "home";
        showToast(state.lang === "te" ? "కొత్త పొలం సేవ్ అయింది!" : "Field profile saved!");
        refreshAdvice(false);
      } catch (err) {
        state.savingProfile = false;
        state.profileError = err.message;
        render();
      }
    };
  }

  // Admin navigation & controls
  document.querySelectorAll("[data-admin-tab]").forEach(b => {
    b.onclick = () => {
      state.adminTab = b.dataset.adminTab;
      if (state.adminTab === "system" || state.adminTab === "sensors") refreshAdminTelemetry();
      render();
    };
  });

  const playBtn = document.getElementById("a-play-btn");
  if (playBtn) {
    playBtn.onclick = () => {
      state.sim.running = !state.sim.running;
      scheduleSim();
      render();
    };
  }

  document.querySelectorAll("[data-a-speed]").forEach(b => {
    b.onclick = () => {
      state.sim.speed = Number(b.dataset.aSpeed);
      scheduleSim();
      render();
    };
  });

  document.querySelectorAll("[data-a-theme]").forEach(b => {
    b.onclick = () => {
      state.theme = b.dataset.aTheme;
      try { localStorage.setItem("km-theme", state.theme); } catch (e) {}
      render();
    };
  });

  document.querySelectorAll("[data-a-scen]").forEach(b => {
    b.onclick = () => applyScenario(b.dataset.aScen, true);
  });

  document.querySelectorAll("[data-a-sensor-mode]").forEach(b => {
    b.onclick = () => {
      state.sensorSimMode = b.dataset.aSensorMode;
      refreshAdvice(false);
    };
  });

  const bindRange = (id, fmtFn, applyFn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.oninput = () => {
      const v = Number(el.value);
      applyFn(v);
      const out = el.previousElementSibling;
      if (out) out.textContent = fmtFn(v);
    };
    el.onchange = () => refreshAdvice(false);
  };
  bindRange("a-in-m", v => v.toFixed(1) + " %", v => { state.sim.theta = v; seedHistory(state.sim); });
  bindRange("a-in-n", v => Math.round(v) + " kg/ha", v => { state.sim.N = v; });
  bindRange("a-in-p", v => Math.round(v) + " kg/ha", v => { state.sim.P = v; });
  bindRange("a-in-k", v => Math.round(v) + " kg/ha", v => { state.sim.K = v; });
  bindRange("a-in-t", v => v.toFixed(1) + " °C", v => { state.sim.tmax = v; });
  bindRange("a-in-r", v => v > 0 ? Math.round(v) + " mm" : "None", v => {
    if (v <= 0) state.sim.rain = null;
    else if (!state.sim.rain || state.sim.rain.at + state.sim.rain.dur <= state.sim.t) state.sim.rain = { at: state.sim.t + 18, mm: v, dur: 5 };
    else state.sim.rain.mm = v;
  });
  bindRange("a-in-rh", v => Math.round(v) + " h", v => {
    if (state.sim.rain) state.sim.rain.at = state.sim.t + v;
  });

  const faultChk = document.getElementById("a-in-fault");
  if (faultChk) faultChk.onchange = () => { state.sim.fault = faultChk.checked; refreshAdvice(false); };

  const aCrop = document.getElementById("a-in-crop");
  if (aCrop) {
    aCrop.onchange = () => {
      state.sim.crop = aCrop.value;
      state.sim.day = Math.min(state.sim.day, state.crops[state.sim.crop].season_days);
      applyScenario(state.activeScenario, true);
    };
  }
  const aArea = document.getElementById("a-in-area");
  if (aArea) aArea.onchange = () => { state.sim.area = Number(aArea.value); refreshAdvice(false); };
  const aFlow = document.getElementById("a-in-flow");
  if (aFlow) aFlow.onchange = () => { state.sim.flow = Number(aFlow.value); refreshAdvice(false); };
  const aDay = document.getElementById("a-in-day");
  if (aDay) aDay.onchange = () => { state.sim.day = Number(aDay.value); refreshAdvice(false); };

  const sampleIngestBtn = document.getElementById("a-send-sample-ingest");
  if (sampleIngestBtn) {
    sampleIngestBtn.onclick = async () => {
      try {
        await postIngestSample({
          node: "KM-TEST-01",
          fw: "0.1",
          seq: Math.floor(Date.now() / 1000) % 10000,
          m: [33.8, 33.4, 33.6],
          n: 305,
          p: 22,
          k: 175,
          ts_soil: 28.4,
          ta: 32.1,
          rh: 58,
          bat: 3.96,
          rssi: -94,
        });
        await refreshAdminTelemetry();
      } catch (err) {
        state.apiError = err.message;
        render();
      }
    };
  }

  // Weather controls
  document.querySelectorAll("[data-a-wx]").forEach(b => {
    b.onclick = () => {
      if (b.dataset.aWx === "live") syncLiveWeather();
      else if (b.dataset.aWx === "imd") { state.sim.wx.ui = "imd"; render(); }
      else useSimulatedWeather();
    };
  });
  const wxLoc = document.getElementById("a-wx-loc");
  if (wxLoc) wxLoc.onchange = () => { state.sim.wx.loc = wxLoc.value; if (state.sim.wx.mode === "live") syncLiveWeather(); };
  const wxProv = document.getElementById("a-wx-prov");
  if (wxProv) wxProv.onchange = () => { state.sim.wx.prov = wxProv.value; if (state.sim.wx.mode === "live") syncLiveWeather(); };
  const wxSync = document.getElementById("a-wx-sync");
  if (wxSync) wxSync.onclick = syncLiveWeather;

  const imdApply = document.getElementById("a-imd-apply");
  if (imdApply) {
    imdApply.onclick = async () => {
      const days = [...document.querySelectorAll("#a-imd-rows .imdrow")].map(r => ({
        tmax: Number(r.querySelector(".i-max").value),
        tmin: Number(r.querySelector(".i-min").value),
        rain_category: r.querySelector(".i-cat").value,
      }));
      try {
        const res = await applyImdForecast({
          location: state.sim.wx.loc,
          days,
          issued_on: document.getElementById("a-imd-date").value || null,
        });
        state.sim.wx.live = res;
        state.sim.wx.mode = "imd";
        state.sim.wx.ui = "imd";
        state.sim.wx.err = null;
        state.sim.startDate = new Date(res.start);
        state.sim.t = 0;
        seedHistory(state.sim);
        state.sim.running = false;
        scheduleSim();
        refreshAdvice(false);
      } catch (err) {
        state.sim.wx.err = err.message;
        render();
      }
    };
  }

  // Admin Tools: Assisted Registration, Auth Unlock, Config Save, Farmer Delete
  const assistedBtn = document.getElementById("a-assisted-register-btn");
  if (assistedBtn) {
    assistedBtn.onclick = () => {
      state.mode = "farmer";
      state.farmerTab = "field";
      state.showOnboarding = true;
      state.onboardingDraft.assisted_by_technician = true;
      scheduleSim();
      render();
    };
  }

  const authForm = document.getElementById("a-auth-form");
  if (authForm) {
    authForm.onsubmit = async e => {
      e.preventDefault();
      const pass = document.getElementById("a-passcode-input").value;
      try {
        await verifyAdminPasscode(pass);
        state.adminPasscode = pass;
        state.adminAuthorised = true;
        state.authError = "";
        refreshAdminTelemetry();
      } catch (err) {
        state.authError = err.message;
        render();
      }
    };
  }

  const cfgForm = document.getElementById("a-config-form");
  if (cfgForm) {
    cfgForm.onsubmit = async e => {
      e.preventDefault();
      try {
        await updateAdminConfig({
          default_location: document.getElementById("cfg-loc").value,
          stale_threshold_minutes: Number(document.getElementById("cfg-stale").value),
          allow_demo_in_farmer_mode: document.getElementById("cfg-demo").checked,
          require_expert_banner: document.getElementById("cfg-banner").checked,
        }, state.adminPasscode);
        await refreshAdminTelemetry();
      } catch (err) {
        state.apiError = err.message;
        render();
      }
    };
  }

  document.querySelectorAll("[data-a-del-farmer]").forEach(b => {
    b.onclick = async () => {
      try {
        await deleteFarmerProfile(b.dataset.aDelFarmer, state.adminPasscode);
        state.farmers = await fetchFarmers();
        if (state.activeFarmerId === b.dataset.aDelFarmer) state.activeFarmerId = state.farmers[0].id;
        await refreshAdminTelemetry();
      } catch (err) {
        state.apiError = err.message;
        render();
      }
    };
  });
}

async function init() {
  window.addEventListener("online", () => { state.online = true; render(); });
  window.addEventListener("offline", () => { state.online = false; render(); });
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.getVoices();
  }

  try {
    state.crops = await getCrops();
  } catch (err) {
    state.crops = {
      paddy: { name_en: "Paddy", name_te: "వరి", season_days: 120, refill_point: 32, field_capacity: 40, wilting_point: 25, root_depth_mm: 300, kc: { initial: 1.05, development: 1.1, mid: 1.2, late: 0.9 }, npk_band: { development: { N: [280, 360], P: [15, 30], K: [120, 240] } }, usual_irrigation_mm: 45, usual_urea_kg_acre: 45 },
    };
  }

  try {
    const imdRes = await fetchImdClasses();
    state.imdClasses = imdRes.classes || [];
  } catch (e) {
    state.imdClasses = [];
  }

  try {
    const fs = await fetchFarmers();
    if (fs.length) state.farmers = fs;
  } catch (e) {
    const cachedF = getCachedFarmers();
    if (cachedF && cachedF.data && cachedF.data.length) state.farmers = cachedF.data;
  }

  applyScenario("dry", false);
  render();
  refreshAdvice(false);
}

init();
