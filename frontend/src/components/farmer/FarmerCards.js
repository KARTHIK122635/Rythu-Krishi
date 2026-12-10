import { CROP_ICONS, IRRIGATION_METHODS, STAGE_LABELS, esc } from "../../utils/format.js";

function moistureWord(level, lang) {
  const map = {
    low: { te: "తక్కువ (Low)", en: "Low", tone: "bad", pct: 22 },
    normal: { te: "సరిపోతుంది (Normal)", en: "Normal", tone: "good", pct: 62 },
    high: { te: "ఎక్కువ (High)", en: "High", tone: "info", pct: 90 },
    unknown: { te: "సమాచారం లేదు", en: "Unavailable", tone: "warn", pct: 0 },
  };
  const m = map[level] || map.unknown;
  return { ...m, label: lang === "te" ? m.te : m.en };
}

function weatherVisual(cond, rain24, lang) {
  if (cond === "rain" || rain24 >= 8) {
    return {
      icon: "🌧️",
      label: lang === "te" ? "వర్షం వచ్చే అవకాశం ఉంది" : "Rain expected",
      tone: "info",
    };
  }
  if (cond === "cloudy" || rain24 > 0) {
    return {
      icon: "⛅",
      label: lang === "te" ? "మబ్బుగా ఉంటుంది (కొద్దిపాటి చినుకులు)" : "Partly cloudy / light rain",
      tone: "info",
    };
  }
  return {
    icon: "☀️",
    label: lang === "te" ? "ఎండగా ఉంటుంది (వర్షం లేదు)" : "Sunny / dry",
    tone: "good",
  };
}

export function renderFarmerDashboardCards({ farmer, crops, adviceRes, lang }) {
  const isTe = lang === "te";
  const cropObj = crops[farmer.crop] || { name_en: farmer.crop, name_te: farmer.crop, season_days: 120 };
  const cropName = isTe ? cropObj.name_te : cropObj.name_en;
  const stageObj = STAGE_LABELS[farmer.stage] || STAGE_LABELS.development;
  const stageText = isTe ? stageObj.te : stageObj.en;
  const irrMethod = IRRIGATION_METHODS.find(m => m.id === farmer.irrigation_method) || IRRIGATION_METHODS[0];

  const dec = (adviceRes && adviceRes.decision) || {};
  const adv = (adviceRes && adviceRes.advice) || {};
  const prov = (adviceRes && adviceRes.provenance) || {};
  const summary = (adviceRes && adviceRes.farmer_summary) || {};
  const wref = dec.weather_ref || {};
  const msgs = adv.messages || [];
  const waterMsg = msgs.find(m => m.domain === "water");
  const nutMsg = msgs.find(m => m.domain === "nutrient");
  const devMsg = msgs.find(m => m.domain === "device");

  const sensorUnavailable = prov.sensor_source === "missing" || prov.sensor_source === "stale" || dec.primary === "no_data";
  const moist = moistureWord(sensorUnavailable ? "unknown" : (summary.moisture_level || "normal"), lang);
  const wx = weatherVisual(summary.weather_condition, wref.rain_24h_mm || 0, lang);

  // Plain-language 24-72h weather summary
  const r24 = wref.rain_24h_mm ?? 0;
  const r48 = wref.rain_48h_mm ?? 0;
  const r72 = wref.rain_72h_mm ?? 0;
  const tmax = wref.tmax_today ?? "--";
  const wxSummary = isTe
    ? `ఈరోజు గరిష్ఠ ఎండ ${tmax}°C. 24 గంటల్లో వర్షం: ${r24} మి.మీ., 3 రోజుల్లో మొత్తం: ${r72} మి.మీ.`
    : `Today's high ~${tmax}°C. Rain expected: ${r24} mm in 24h, ${r48} mm in 48h, ${r72} mm over 3 days.`;

  const waterAdviceText = sensorUnavailable
    ? (isTe ? "సెన్సార్ సమాచారం అందుబాటులో లేదు, అందుకే నీటి మోతాదు ఆపాము." : "Sensor data unavailable; irrigation quantity is withheld.")
    : (waterMsg ? (isTe ? waterMsg.te.text : waterMsg.en.text) : (isTe ? "నేలలో తేమ సరిపోతుంది." : "Soil moisture is adequate."));

  let fertBadge = { tone: "good", label: isTe ? "అవసరం లేదు" : "Not needed" };
  let fertMain = isTe ? "ఇప్పుడు ఎరువు వేయాల్సిన అవసరం లేదు." : "No fertiliser needed right now.";
  let fertWhy = isTe ? "పంట దశకు సరిపడా పోషకాలు ఉన్నాయి." : "Nutrients are within the illustrative stage target.";
  if (sensorUnavailable) {
    fertBadge = { tone: "warn", label: isTe ? "సెన్సార్ అవసరం" : "Withheld" };
    fertMain = isTe ? "సెన్సార్ / నేల పరీక్ష లేకుండా ఎరువు మోతాదు ఇవ్వలేము." : "Fertiliser quantity withheld without reliable soil readings.";
    fertWhy = isTe ? "ముందుగా సెన్సార్ లేదా సాయిల్ హెల్త్ కార్డు తనిఖీ చేయండి." : "Verify sensor or Soil Health Card values first.";
  } else if (nutMsg) {
    if (nutMsg.code === "fert_apply") {
      fertBadge = { tone: "warn", label: isTe ? "ఎరువు వేయండి" : "Apply" };
    } else if (nutMsg.code === "fert_hold") {
      fertBadge = { tone: "info", label: isTe ? "వర్షం తర్వాత" : "Hold for rain" };
    }
    fertMain = isTe ? nutMsg.te.text : nutMsg.en.text;
    fertWhy = isTe ? nutMsg.te.why : nutMsg.en.why;
  }

  const alerts = [];
  if (devMsg) alerts.push({ tone: "bad", text: isTe ? `${devMsg.te.title}: ${devMsg.te.text}` : `${devMsg.en.title}: ${devMsg.en.text}` });
  if (prov.sensor_source === "missing" || prov.sensor_source === "stale") {
    alerts.push({ tone: "warn", text: isTe ? adv.te.text : adv.en.text });
  }
  if (wref.rain_48h_mm >= 15) {
    alerts.push({
      tone: "info",
      text: isTe ? "48 గంటల్లో భారీ వర్ష సూచన ఉంది — ఎరువు వృథా కాకుండా ఆపండి." : "Heavy rain expected in 48h — hold fertiliser application.",
    });
  }

  return `
    <div class="f-cards-grid">
      <!-- 1. My Field -->
      <article class="f-card">
        <div class="f-card-head">
          <h3><span>${CROP_ICONS[farmer.crop] || "🌱"}</span> ${isTe ? "నా పొలం" : "My Field"}</h3>
          <span class="km-badge good">${esc(stageText)}</span>
        </div>
        <div class="f-card-val">${esc(cropName)} · ${farmer.area_acres} ${isTe ? "ఎకరాలు" : "acres"}</div>
        <p class="f-card-copy">
          ${isTe ? "నీటి పద్ధతి:" : "Irrigation:"} ${irrMethod.icon} ${esc(isTe ? irrMethod.te : irrMethod.en)} · ${isTe ? "రోజు" : "Day"} ${farmer.day_of_season || 40}/${cropObj.season_days}
        </p>
      </article>

      <!-- 2. Water Status -->
      <article class="f-card">
        <div class="f-card-head">
          <h3><span>💧</span> ${isTe ? "నీటి స్థితి" : "Water Status"}</h3>
          <span class="km-badge ${moist.tone}">${esc(moist.label)}</span>
        </div>
        <div class="f-moisture-meter" role="img" aria-label="${esc(moist.label)}">
          <div class="f-moisture-fill" style="width:${moist.pct}%"></div>
        </div>
        <div class="f-moisture-labels">
          <span>${isTe ? "తక్కువ" : "Low"}</span>
          <span>${isTe ? "సరిపోతుంది" : "Normal"}</span>
          <span>${isTe ? "ఎక్కువ" : "High"}</span>
        </div>
        <p class="f-card-copy">${esc(waterAdviceText)}</p>
      </article>

      <!-- 3. Weather -->
      <article class="f-card">
        <div class="f-card-head">
          <h3><span>${wx.icon}</span> ${isTe ? "వాతావరణం" : "Weather"}</h3>
          <span class="km-badge ${wx.tone}">${esc(wref.live ? (wref.source && wref.source.name) || "Live" : (isTe ? "నమూనా (DEMO)" : "Simulated DEMO"))}</span>
        </div>
        <div class="f-card-val">${esc(wx.label)}</div>
        <p class="f-card-copy">${esc(wxSummary)}</p>
      </article>

      <!-- 4. Fertilizer Advice -->
      <article class="f-card">
        <div class="f-card-head">
          <h3><span>🌿</span> ${isTe ? "ఎరువు సలహా" : "Fertiliser Advice"}</h3>
          <span class="km-badge ${fertBadge.tone}">${esc(fertBadge.label)}</span>
        </div>
        <div class="f-card-val" style="font-size:18px">${esc(fertMain)}</div>
        <p class="f-card-copy">${esc(fertWhy)}</p>
      </article>

      <!-- 5. Crop Health / Alerts -->
      <article class="f-card wide">
        <div class="f-card-head">
          <h3><span>🛡️</span> ${isTe ? "పంట ఆరోగ్యం & హెచ్చరికలు" : "Crop Health & Alerts"}</h3>
          <span class="km-badge ${alerts.length ? "warn" : "good"}">${alerts.length ? (isTe ? `${alerts.length} గమనికలు` : `${alerts.length} Alert(s)`) : (isTe ? "సమస్య లేదు" : "All clear")}</span>
        </div>
        ${alerts.length ? alerts.map(a => `<div class="km-banner ${a.tone}">${esc(a.text)}</div>`).join("") : `
          <p class="f-card-copy">${isTe ? "ప్రస్తుతం సెన్సార్ లేదా పంటలో పెద్ద హెచ్చరికలు లేవు." : "No urgent sensor or crop health warnings right now."}</p>
        `}
        <div class="f-safety-box">
          ${isTe
            ? "నిపుణుల పరిశీలన గమనిక: పంట, ఎరువు మోతాదులు ప్రయోగాత్మక విలువలు మాత్రమే. పొలంలో అమలు చేసే ముందు స్థానిక వ్యవసాయ అధికారి / KVK నిపుణుడితో నిర్ధారించుకోండి."
            : "Expert review required: Crop parameters and nutrient dose caps are illustrative prototype values and must be verified with ANGRAU / KVK agronomists."}
        </div>
      </article>
    </div>
  `;
}
