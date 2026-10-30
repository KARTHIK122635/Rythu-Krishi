/* Kisan Mitra interactive presentation: navigation + live widgets.
   Decisions come from the same engine as the console (window.KMLocal, a port of backend/app/engine.py). */
(function () {
"use strict";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const KM = window.KMLocal, CROPS = KM.CROPS, ACRE = 4046.86;
const fmt = n => Math.round(n).toLocaleString("en-IN");
const fmtL = l => l >= 1e7 ? (l / 1e7).toFixed(l >= 1e8 ? 0 : 1).replace(/\.0$/, "") + " crore litres" : l >= 1e5 ? (l / 1e5).toFixed(1).replace(/\.0$/, "") + " lakh litres" : fmt(l) + " litres";
const rs = n => "₹" + Math.round(n).toLocaleString("en-IN");

/* ================= navigation ================= */
const stage = $("#stage"), slides = $$(".slide");
let cur = 0;
const fit = () => { stage.style.transform = `translate(-50%,-50%) scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})`; };
addEventListener("resize", fit); fit();
const enterHooks = {};
function go(n, fromHash) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  slides.forEach((el, i) => { el.classList.toggle("on", i === n); el.classList.toggle("past", i < n); });
  cur = n;
  $("#progress").style.width = ((n + 1) / slides.length * 100) + "%";
  $("#pg").textContent = `${n + 1} / ${slides.length}`;
  $("#chrome").style.display = (n === 0 || n === slides.length - 1) ? "none" : "flex";
  if (!fromHash) history.replaceState(null, "", "#" + (n + 1));
  if (enterHooks[n]) enterHooks[n]();
}
const toggle = (el, on) => el.classList.toggle("on", on === undefined ? !el.classList.contains("on") : on);
function openConsole() {
  const f = $("#cif"); if (!f.srcdoc) f.srcdoc = window.__CONSOLE;
  toggle($("#cframe"), true);
}
function buildOverview() {
  $("#ovgrid").innerHTML = slides.map((s, i) => `<button data-i="${i}"><small>${i + 1}</small>${s.dataset.title}</button>`).join("");
  $("#ovgrid").addEventListener("click", e => { const b = e.target.closest("button"); if (b) { toggle($("#overview"), false); go(+b.dataset.i); } });
}
function toggleFull() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen && document.documentElement.requestFullscreen(); }
addEventListener("keydown", e => {
  const t = e.target.tagName;
  if (e.key === "Escape") { toggle($("#overview"), false); toggle($("#cframe"), false); toggle($("#srcpanel"), false); return; }
  if (["INPUT", "SELECT", "TEXTAREA"].includes(t)) return;
  if (t === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (k === "ArrowRight" || k === "PageDown" || k === " ") { e.preventDefault(); go(cur + 1); }
  else if (k === "ArrowLeft" || k === "PageUp") { e.preventDefault(); go(cur - 1); }
  else if (k === "Home") go(0); else if (k === "End") go(slides.length - 1);
  else if (k === "o" || k === "O") toggle($("#overview"));
  else if (k === "s" || k === "S") openSources();
  else if (k === "c" || k === "C") openConsole();
  else if (k === "f" || k === "F") toggleFull();
});
$("#prev").onclick = () => go(cur - 1); $("#next").onclick = () => go(cur + 1);
$("#tb-ov").onclick = () => toggle($("#overview")); $("#tb-src").onclick = () => openSources();
$("#tb-console").onclick = openConsole; $("#tb-full").onclick = toggleFull; $("#cclose").onclick = () => toggle($("#cframe"), false);
document.addEventListener("click", e => {
  const g = e.target.closest("[data-goto]"); if (g) go(+g.dataset.goto - 1);
  if (e.target.closest("[data-console]")) openConsole();
});
let toastT; function toast(t) { const el = $("#toast"); el.textContent = t; el.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => el.style.opacity = 0, 4200); }

/* ================= the field model (shared by slides 5, 6, 9) ================= */
const today = new Date(); today.setHours(10, 0, 0, 0);
const OFFS = [0.6, -0.4, -0.2];
const bandOf = f => { const c = CROPS[f.crop], b = c.npk_band[f.stage]; return {N: b.N, P: b.P, K: b.K, refill: c.refill_point, fc: c.field_capacity, crit: c.wilting_point + 0.3 * (c.refill_point - c.wilting_point)}; };
const F = {crop: "paddy", stage: "development", area: 0.5, lps: 9, theta: 34, N: 300, P: 22, K: 180, tmax: 33, rain: null, fault: false, scen: "dry"};
const SCEN = [
  {id: "normal", name: "Normal day", f: b => ({theta: b.refill + 6, N: b.N[0] + 30, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 32, rain: null, fault: false})},
  {id: "dry", name: "Dry spell", f: b => ({theta: b.refill + 1.8, N: b.N[0] + 25, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 35, rain: null, fault: false})},
  {id: "rain", name: "Rain coming", f: b => ({theta: b.refill + 1.8, N: b.N[0] + 25, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 33, rain: {at: 10, mm: 24, dur: 5}, fault: false})},
  {id: "lowN", name: "Low nitrogen", f: b => ({theta: b.refill + 6, N: b.N[0] - 60, P: b.P[0] - 6, K: b.K[0] + 30, tmax: 32, rain: null, fault: false})},
  {id: "lowNrain", name: "Low N + heavy rain", f: b => ({theta: b.refill + 6, N: b.N[0] - 60, P: b.P[0] + 6, K: b.K[0] + 30, tmax: 30, rain: {at: 14, mm: 40, dur: 6}, fault: false})},
  {id: "fault", name: "Faulty sensor", f: b => ({theta: b.refill + 5, N: b.N[0] + 25, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 32, rain: null, fault: true})},
  {id: "crit", name: "Critical dry", f: b => ({theta: b.crit - 0.6, N: b.N[0] + 20, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 37, rain: null, fault: false})},
];
const probesOf = f => [0, 1, 2].map(i => ({id: "P" + (i + 1), readings: Array.from({length: 6}, (_, k) => (f.fault && i === 1) ? 2.1 : +(f.theta + 0.12 * (5 - k) + OFFS[i]).toFixed(2))}));
const rainArr = f => { const r = new Array(72).fill(0); if (f.rain) for (let h = 0; h < 72; h++) if (h >= f.rain.at && h < f.rain.at + f.rain.dur) r[h] = f.rain.mm / f.rain.dur; return r; };
function run(f) {
  const w = {source: null, start: new Date(today), tmax: [f.tmax, f.tmax, f.tmax], tmin: [f.tmax - 9, f.tmax - 9, f.tmax - 9], rain_mm_hourly: rainArr(f), rain_upper_mm_hourly: null};
  const field = {crop: f.crop, stage: f.stage, area_acres: f.area, pump_lpm: f.lps * 60, latitude: 13.63, irrigation_efficiency: 0.75};
  const d = KM.decide(field, probesOf(f), {N: f.N, P: f.P, K: f.K}, w);
  return {d, a: KM.buildAdvice(d), f};
}
const scenField = id => { const b = bandOf(F), v = SCEN.find(s => s.id === id).f(b); return {...F, theta: v.theta, N: v.N, P: v.P, K: v.K, tmax: v.tmax, fault: v.fault, rain: v.rain, scen: id}; };
const renders = [];
const HANDLED = {};
function refresh() { const R = run(F); renders.forEach(fn => fn(R)); }
function applyScen(id) { Object.assign(F, scenField(id)); for (const k in HANDLED) delete HANDLED[k]; for (const k in PAGE) delete PAGE[k]; refresh(); }

/* ================= shared drawing helpers ================= */
function chart(svg, R) {
  const irr = R.d.irrigation;
  if (!irr.trajectory.length) { svg.innerHTML = `<text x="20" y="40" font-size="20" fill="#5A5A6E">No forecast: no reliable sensor reading.</text>`; return; }
  const W = 560, H = 280, L = 46, Rr = 10, T = 12, B = 46, tr = irr.trajectory, wi = irr.trajectory_with_irrigation;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const all = tr.map(p => p.moisture).concat(wi ? wi.map(p => p.moisture) : []);
  const lo = Math.floor(Math.min(...all, irr.critical_point) - 2), hi = Math.ceil(Math.max(...all, irr.field_capacity) + 2);
  const X = h => L + h / 72 * (W - L - Rr), Y = v => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const line = (pts, col, wd, dash) => `<polyline fill="none" stroke="${col}" stroke-width="${wd}" ${dash ? 'stroke-dasharray="7 5"' : ""} stroke-linejoin="round" points="${pts.map(p => X(p.hour).toFixed(1) + "," + Y(p.moisture).toFixed(1)).join(" ")}"/>`;
  let s = "";
  for (let v = Math.ceil(lo / 5) * 5; v <= hi; v += 5) s += `<line x1="${L}" x2="${W - Rr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#E4E6F4"/><text x="${L - 6}" y="${Y(v) + 6}" text-anchor="end" font-size="17" fill="#5A5A6E">${v}%</text>`;
  s += `<rect x="${L}" y="${Y(irr.field_capacity)}" width="${W - L - Rr}" height="${Y(irr.refill_point) - Y(irr.field_capacity)}" fill="#E3F1E2" opacity=".75"/>`;
  s += `<line x1="${L}" x2="${W - Rr}" y1="${Y(irr.refill_point)}" y2="${Y(irr.refill_point)}" stroke="#2E7D32" stroke-width="2" stroke-dasharray="6 4"/>`;
  s += `<line x1="${L}" x2="${W - Rr}" y1="${Y(irr.critical_point)}" y2="${Y(irr.critical_point)}" stroke="#B3321F" stroke-width="2" stroke-dasharray="2 4"/>`;
  tr.forEach((p, i) => { if (i && p.rain_mm > 0) { const bh = Math.min(46, p.rain_mm * 7); s += `<rect x="${X(p.hour - 1)}" y="${H - B - bh}" width="${Math.max(3, X(1) - X(0))}" height="${bh}" fill="#1F6AA8" opacity=".35"/>`; } });
  [0, 24, 48, 72].forEach(h => s += `<text x="${X(h)}" y="${H - 14}" text-anchor="${h === 72 ? "end" : h === 0 ? "start" : "middle"}" font-size="17" fill="#5A5A6E">${h === 0 ? "now" : "+" + h + " h"}</text>`);
  s += line(tr, "#1F6AA8", 3, true);
  if (wi) { s += line(wi, "#4950BC", 4); s += `<circle cx="${X(irr.start_in_hours)}" cy="${Y(tr[irr.start_in_hours].moisture)}" r="7" fill="#4950BC"/>`; }
  s += `<circle cx="${X(0)}" cy="${Y(tr[0].moisture)}" r="7" fill="#272525"/>`;
  svg.innerHTML = s;
}
const TONE = {irrigate_now: ["#FF9C8F", "Water · urgent"], irrigate_evening: ["#F2C46B", "Water"], wait_rain: ["#8EC5F2", "Water · save"], water_ok: ["#8FD694", "Water"], fert_apply: ["#F0B27A", "Fertiliser"], fert_hold: ["#8EC5F2", "Fertiliser · wait"], fert_ok: ["#8FD694", "Fertiliser"], check_sensor: ["#FF9C8F", "Device"], no_data: ["#FF9C8F", "Device"]};
const PAGE = {};
function phone(el, R, lang, key) {
  const ms = R.a.messages, labels = R.a.buttons[lang];
  let i = Math.min(PAGE[key] || 0, ms.length - 1); PAGE[key] = i;
  const m = ms[i], [tone, tag] = TONE[m.code] || ["#8FD694", m.domain], k = key + ":" + m.code + ":" + m.en.text, done = HANDLED[k];
  const main = lang === "te" ? `<div class="te" lang="te">${esc(m.te.text)}</div><div class="en">${esc(m.en.text)}</div>` : `<div class="en" style="opacity:1;font-size:28px">${esc(m.en.text)}</div>`;
  const why = lang === "te" ? `<span class="te" lang="te">${esc(m.te.why)}</span>` : esc(m.en.why);
  const ref = m.reference ? `<div class="why">📡 ${esc(m.reference[lang])}</div>` : "";
  el.innerHTML = `<div class="phone compact"><div class="app"><span style="font-size:30px">🌱</span><div style="flex:1">Kisan Mitra<small>Ramaiah’s field · ${CROPS[F.crop].name_en} · ${F.area} acre</small></div>` +
    (ms.length > 1 ? `<div class="pager"><button data-act="prev" aria-label="Previous message">‹</button><span>${i + 1}/${ms.length}</span><button data-act="next" aria-label="Next message">›</button></div>` : "") + `</div>` +
    `<div class="bubble"><div class="tag" style="color:${tone}">${tag}</div>${main}<div class="why"><b>${lang === "te" ? "కారణం" : "Why"}:</b> ${why}</div>${ref}<div class="acts">` +
    (m.actionable ? (done ? `<span style="font-size:24px;opacity:.85">✓ ${esc(done)}</span>` : `<button class="ok" data-act="done">${labels.done}</button><button data-act="skip">${labels.skip}</button>`) : "") +
    `<button data-act="speak">▶ ${lang === "te" ? "వినండి" : "Listen"}</button></div></div>` +
`</div>`;
  el.onclick = e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.act === "prev" || b.dataset.act === "next") { PAGE[key] = (i + (b.dataset.act === "next" ? 1 : ms.length - 1)) % ms.length; return refreshPhones(R); }
    if (b.dataset.act === "speak") return speak(lang === "te" ? m.te.text + " " + m.te.why : m.en.text + " " + m.en.why, lang);
    if (b.dataset.act === "skip") { HANDLED[k] = "Skipped"; toast("Logged as skipped. The model learns from this too."); return refreshPhones(R); }
    HANDLED[k] = "Done"; let msg = "Logged as done.";
    const irr = R.d.irrigation, c = CROPS[F.crop];
    if (m.domain === "water" && m.code !== "wait_rain") { F.theta = Math.min(c.field_capacity, F.theta + irr.net_mm / c.root_depth_mm * 100); msg = `Irrigated ${irr.net_mm} mm. The field is now watered, so the advice updates.`; }
    if (m.domain === "nutrient" && m.code === "fert_apply") { const d = Object.fromEntries(R.d.nutrients.doses.map(x => [x.nutrient, x.kg_per_acre])); F.N += (d.N || 0) * 0.46 / 0.404686; F.P += (d.P || 0) * 0.46 / 0.404686; F.K += (d.K || 0) * 0.6 / 0.404686; msg = "Fertiliser applied. Nutrient levels updated."; }
    toast(msg); refresh();
  };
}
const refreshPhones = R => { phoneRenders.forEach(fn => fn(R)); };
const phoneRenders = [];
function speak(text, lang) {
  try {
    if (!("speechSynthesis" in window)) return toast("Voice is not available in this browser.");
    const u = new SpeechSynthesisUtterance(text), vs = speechSynthesis.getVoices(), want = lang === "te" ? "te" : "en";
    const v = vs.find(x => x.lang && x.lang.toLowerCase().startsWith(want));
    if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = want === "te" ? "te-IN" : "en-IN"; if (want === "te") toast("No Telugu voice on this device (the product uses Bhashini). Switch to English to listen."); }
    u.rate = 0.95; speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) { toast("Voice playback failed on this device."); }
}
function scenChips(el) {
  el.innerHTML = SCEN.map(s => `<button class="chipb" data-id="${s.id}" aria-pressed="false">${s.name}</button>`).join("");
  el.onclick = e => { const b = e.target.closest("button"); if (b) applyScen(b.dataset.id); };
  return () => $$("button", el).forEach(b => b.setAttribute("aria-pressed", String(b.dataset.id === F.scen)));
}
function seg(el, onPick) {
  el.onclick = e => { const b = e.target.closest("button"); if (!b) return; $$("button", el).forEach(x => x.setAttribute("aria-pressed", String(x === b))); onPick(b.dataset.l || b.dataset.p); };
}
const setCtl = (id, v, txt) => { const i = $("#" + id); if (document.activeElement !== i) i.value = v; $("#" + id + "v").textContent = txt; };
const bind = (id, fn) => $("#" + id).addEventListener("input", e => fn(+e.target.value));
const dec = (el, cls, html) => { el.className = "dec " + cls; el.innerHTML = html; };
const tile = (p, bad) => `<div class="probe ${bad ? "bad" : ""}"><b>${p.v.toFixed(1)}%</b><span>${p.id}${bad ? " · fault" : ""}</span></div>`;
const probeTiles = (R, f) => probesOf(f).map(p => tile({id: p.id, v: p.readings[5]}, R.d.sensor_health.faulty.some(x => x.id === p.id))).join("");
function primaryClass(code) { return {irrigate_now: "bad", irrigate_evening: "warn", check_sensor: "warn", fert_apply: "warn", wait_rain: "info", fert_hold: "info"}[code] || "good"; }

/* ================= slide 2: challenge + solution ================= */
const tagSrc = h => h.replace(/\[((?:[SE]\d+)(?:, [SE]\d+)*)(, not yet opened)?\]/g, (m, ids, extra) => ids.split(", ").map(id => `<button class="srcchip" data-src="${id}" style="font-size:17px;padding:0 8px"><i class="dot ${id[0] === "E" ? "est" : (id === "S4" ? "ptr" : "ok")}"></i>${id}</button>`).join(" ") + (extra ? " (not yet opened)" : ""));
const STATS = [
  "<b>30–40% more water than the crop needs.</b> <i>Our estimate</i>: we found no published source for this figure [E1]. Related and sourced: NITI Aayog says India uses 2–3 times the water per tonne of grain as China, Brazil or the USA [S3]; IRRI reports that alternate wetting and drying can cut rice irrigation by up to 30% [S4, not yet opened].",
  "<b>20–25% soil fertility lost in a decade.</b> <i>Our estimate</i>: no published source found [E1], so do not quote it as a fact. The pilot will measure soil NPK against Soil Health Card lab tests [S12].",
  "<b>Up to 30% higher input costs.</b> Farmers pay for water, power and fertiliser the crop never uses. <i>Our estimate</i>: no published source found [E1]; pilot data will replace it.",
  "<b>Siloed data.</b> Soil, water and weather data are rarely combined for one small farmer's field. <i>Our observation</i>, not a measured figure: we have not surveyed existing precision-agriculture tools, so we make no claim about their cost or language [E1].",
];
$("#statDetail").innerHTML = tagSrc("<b>Tap a card.</b> The three percentages are our estimates, not published facts. The 86% below is sourced [S1, S2].");
$$("[data-stat]").forEach(b => b.onclick = () => { $$("[data-stat]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); $("#statDetail").innerHTML = tagSrc(STATS[+b.dataset.stat]); });
function waste() { const a = +$("#acres2").value; $("#acres2v").textContent = a + (a === 1 ? " acre" : " acres"); $("#waste2").textContent = fmtL(a * 1200 * ACRE * 0.30); }
$("#acres2").addEventListener("input", waste); waste();
enterHooks[1] = () => { const el = $("#big86"); let t0 = null; const step = ts => { t0 = t0 || ts; const p = Math.min(1, (ts - t0) / 900); el.textContent = Math.round(86 * (1 - Math.pow(1 - p, 3))) + "%"; if (p < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };

/* ================= slide 3: architecture + AI engine ================= */
const ARCH = [
  {n: "Data sources", it: [["IoT sensor node (optional)", "n", "Planned. The demo uses simulated probes; the ESP32 solar node with LoRa/GSM is the hardware plan."], ["Weather API (IMD)", "p", "Partial. A live forecast works today (Open-Meteo) and the official IMD forecast can be entered by hand. IMD’s own API needs credentials."], ["Soil Health Card", "p", "Partial. Lab values are entered as N, P and K."], ["Farmer’s crop & sowing date", "w", "Working. Crop, growth stage and field size are inputs today."]]},
  {n: "Data layer", it: [["Ingestion API", "p", "Partial. One advice endpoint today; sensor ingestion is planned."], ["Cleaning & validation", "w", "Working. Range and missing-data checks run on every request."], ["Sensor health checks", "w", "Working. Cross-probe checks on every request."], ["Time-series store", "n", "Planned (PostgreSQL + TimescaleDB)."]]},
  {n: "AI engine", it: [["Irrigation Forecaster", "w", "LSTM + FAO-56 crop water model predicts soil moisture 72 h ahead and skips watering when rain is due. Today: a rule-based FAO-56 water balance (Hargreaves ET0 × crop coefficient + field losses, hourly for 72 h); the LSTM is trained as pilot data comes in."], ["Nutrient Advisor", "w", "XGBoost trained on NPK, crop stage and ICAR dose tables recommends kg of urea, DAP and MOP per plot. Today: a rule-based comparison with the crop-stage band, capped doses, held when heavy rain is due; XGBoost follows pilot data."], ["Sensor Health Monitor", "w", "Anomaly detection flags faulty or drifting sensors and calibrates NPK readings against lab values. Today: cross-probe checks (range, stuck, disagreement); an Isolation Forest and lab calibration come with the pilot."]]},
  {n: "Decide & explain", it: [["FAO-56 and ICAR safety limits", "w", "Working. Dose caps and rain holds are in place; the values are illustrative until an agronomist reviews them."], ["Plain-language “why”", "w", "Working. Every message carries its reason, and with a live forecast it names the source."], ["Telugu translation", "p", "Partial. Template-based Telugu; it needs native-speaker review."]]},
  {n: "Delivery", it: [["Mobile app", "p", "Partial. A web console today; a React PWA is planned."], ["SMS for basic phones", "p", "Partial. SMS preview with character and segment counts; a DLT-registered gateway is planned."], ["Telugu voice (Bhashini)", "n", "Planned. Browser voice reads advice aloud today (Telugu needs a Telugu voice on the device)."]]},
];
const GLYPH = {w: ["●", "Working", "#2E7D32"], p: ["◐", "Partial", "#4950BC"], n: ["○", "Planned", "#8A5200"]};
$("#arch").innerHTML = ARCH.map((l, li) => `<div class="card grow col" style="gap:8px;padding:16px 16px;min-width:0"><div class="row" style="align-items:center;gap:10px"><div class="num" style="width:42px;height:42px;font-size:24px">${li + 1}</div><h3 style="margin:0;font-size:28px;line-height:1.1">${l.n}</h3></div>` +
  l.it.map((x, ii) => `<button class="itm" data-l="${li}" data-i="${ii}" aria-pressed="false"><span style="color:${GLYPH[x[1]][2]}">${GLYPH[x[1]][0]}</span> ${x[0]}</button>`).join("") + `</div>`).join("");
function showItem(li, ii) {
  $$(".itm").forEach(b => b.setAttribute("aria-pressed", String(+b.dataset.l === li && +b.dataset.i === ii)));
  const x = ARCH[li].it[ii];
  $("#archDetail").innerHTML = `<b>${x[0]}</b> · <b style="color:${GLYPH[x[1]][2]}">${GLYPH[x[1]][0]} ${GLYPH[x[1]][1]}</b><br>${x[2]}<br><span class="hint">● working · ◐ partial · ○ planned</span>`;
}
$("#arch").onclick = e => { const b = e.target.closest(".itm"); if (b) showItem(+b.dataset.l, +b.dataset.i); };
showItem(2, 0);

/* ================= slide 4: product tour ================= */
const sync6 = scenChips($("#scen6")); let lang6 = "te";
function renderPhone6(R) {
  if (lang6 !== "sms") return phone($("#phone6"), R, lang6, "s6");
  const s = R.a.sms.te;
  $("#phone6").innerHTML = `<div class="label" style="margin-bottom:8px">The same advice as an SMS, for basic phones</div><div class="sms" style="font-size:26px">${esc(today.toLocaleDateString("en-IN", {day: "2-digit", month: "short"}))}\n${esc(s.text)}</div><p class="hint" style="margin-top:8px">${s.chars} characters · ${s.segments} SMS (Telugu SMS fits 70 characters)</p>`;
  $("#phone6").onclick = null;
}
renders.push(R => {
  sync6(); $("#probes6").innerHTML = probeTiles(R, F);
  setCtl("m6", F.theta, F.theta.toFixed(1) + " %"); setCtl("n6", F.N, Math.round(F.N) + " kg/ha");
  setCtl("r6", F.rain ? F.rain.mm : 0, F.rain ? F.rain.mm + " mm" : "None"); $("#f6").checked = F.fault;
  chart($("#chart6"), R); const m = R.a.en; dec($("#dec6"), primaryClass(R.a.code), `<b>${esc(m.title)}</b>${esc(m.text)}`);
  renderPhone6(R);
});
phoneRenders.push(renderPhone6);
seg($("#lang6"), l => { lang6 = l; refresh(); });
bind("m6", v => { F.theta = v; refresh(); }); bind("n6", v => { F.N = v; refresh(); });
bind("r6", v => { F.rain = v > 0 ? {at: 18, mm: v, dur: 5} : null; refresh(); });
$("#f6").onchange = e => { F.fault = e.target.checked; refresh(); };

/* ================= slide 5: three AI features (tabs) ================= */
const base7 = () => { const b = bandOf(F); return {...F, theta: b.refill + 1.8, tmax: 35, rain: null, fault: false, N: b.N[0] + 25, P: b.P[0] + 8, K: b.K[0] + 40}; };
function slide7() {
  const mm = +$("#r7").value; $("#r7v").textContent = mm + " mm";
  const A = run(base7()), B = run({...base7(), tmax: 33, rain: mm > 0 ? {at: 5, mm, dur: 5} : null});
  chart($("#chart7a"), A); chart($("#chart7b"), B);
  const head = (R, label) => { const i = R.d.irrigation, usual = CROPS[F.crop].usual_irrigation_mm * F.area * ACRE;
    if (i.action === "irrigate_evening" || i.action === "irrigate_now") return [i.action === "irrigate_now" ? "bad" : "warn", `<b>${label} → irrigate ${i.net_mm} mm ${i.action === "irrigate_now" ? "now" : "this evening"}</b>${fmt(i.litres)} litres, about ${i.pump_minutes} minutes of pumping.`];
    if (i.action === "wait_rain") return ["info", `<b>${label} → skip, save ~${fmt(Math.round(usual / 1000) * 1000)} L</b>${i.rain_next_24h_mm} mm of rain in 24 h refills the soil, against the usual ${CROPS[F.crop].usual_irrigation_mm} mm schedule.`];
    return ["good", `<b>${label} → no irrigation needed</b>Moisture stays above the refill point.`]; };
  let h = head(A, "Dry spell"); dec($("#dec7a"), h[0], h[1]);
  h = head(B, mm < 8 ? `Only ${mm} mm of rain` : "Rain coming"); dec($("#dec7b"), h[0], h[1]);
}
bind("r7", slide7);
function base8() { const b = bandOf(F); return {...F, theta: b.refill + 5, tmax: 32, P: b.P[0] + 8, K: b.K[0] + 40, N: +$("#n8").value, fault: $("#f8").checked, rain: +$("#r8").value > 0 ? {at: 20, mm: +$("#r8").value, dur: 6} : null}; }
function slide8() {
  const b = bandOf(F); if (!$("#n8").dataset.init) { $("#n8").value = b.N[0] - 60; $("#n8").dataset.init = 1; }
  const f = base8(), R = run(f), n = R.d.nutrients, st = n.status || {};
  $("#n8v").textContent = Math.round(f.N) + " kg/ha"; $("#r8v").textContent = f.rain ? f.rain.mm + " mm" : "None";
  const AX = {N: [0, 500], P: [0, 90], K: [0, 400]};
  $("#npk8").innerHTML = ["N", "P", "K"].filter(k => st[k]).map(k => { const s = st[k], [lo, hi] = AX[k], p = x => Math.max(0, Math.min(100, (x - lo) / (hi - lo) * 100)).toFixed(1);
    return `<div class="nrow"><b>${k}</b><div class="ntrack"><div class="band" style="left:${p(s.low)}%;width:${p(s.high) - p(s.low)}%"></div><div class="dot" style="left:${p(s.value)}%;background:${s.state === "ok" ? "#2E7D32" : "#C77A00"}"></div></div><span>${Math.round(s.value)} <span class="chip ${s.state === "ok" ? "w" : "n"}">${s.state}</span></span></div>`; }).join("");
  const doses = n.doses.map(d => `${d.kg_per_acre} kg ${d.product === "dap" ? "DAP" : d.product === "mop" ? "MOP" : "urea"}`).join(" + ");
  if (n.action === "hold_rain") dec($("#dec8n"), "info", `<b>Wait: ${n.rain_next_48h_mm} mm of rain is due</b>Fertiliser would wash nitrogen into streams and groundwater. Apply after the rain.`);
  else if (n.action === "apply") dec($("#dec8n"), "warn", `<b>Apply ${doses} per acre</b>Targeted dose${n.doses.some(d => d.capped) ? ", capped at the ICAR-style split limit" : ""}.`);
  else dec($("#dec8n"), "good", `<b>No fertiliser needed</b>All nutrients are inside the target range.`);
  $("#probes8").innerHTML = probeTiles(R, f); const sh = R.d.sensor_health;
  if (sh.faulty.length) dec($("#dec8s"), "bad", `<b>${sh.faulty.map(x => x.id).join(", ")} flagged and excluded</b>It reads about 2% while the others read ~${sh.moisture_now}%. Advice uses the healthy probes, and the farmer hears: “check sensor”.`);
  else dec($("#dec8s"), "good", `<b>All three probes agree</b>Soil moisture ${sh.moisture_now}%. Break P2 to see what happens.`);
}
bind("n8", slide8); bind("r8", slide8); $("#f8").onchange = slide8;
function showTab(p) { ["irr", "nut", "sen"].forEach(k => { $("#p5-" + k).style.display = k === p ? (k === "irr" ? "flex" : "flex") : "none"; }); }
seg($("#tabs5"), showTab); showTab("irr"); slide7(); slide8(); renders.push(slide7);

/* ================= slide 6: impact + SDGs ================= */
const IMP = {};
function impact() {
  const pct = +$("#w12").value / 100, mm = +$("#mm12").value, lift = +$("#lift12").value, eff = +$("#eff12").value / 100, urea = +$("#urea12").value, farms = +$("#farms12").value;
  const L = mm * ACRE * pct, kwh = L * 9.81 * lift / eff / 3.6e6, co2 = kwh * 0.675 + urea * 4.16;
  Object.assign(IMP, {L, urea, kwh, co2});
  $("#w12v").textContent = Math.round(pct * 100) + "%"; $("#mm12v").textContent = mm + " mm"; $("#lift12v").textContent = lift + " m"; $("#eff12v").textContent = Math.round(eff * 100) + "%"; $("#urea12v").textContent = urea + " kg"; $("#farms12v").textContent = fmt(farms);
  $("#k12w").textContent = "~" + fmtL(L).replace(" litres", " L"); $("#k12u").textContent = "~" + urea + " kg"; $("#k12e").textContent = "~" + fmt(Math.round(kwh / 10) * 10) + " kWh"; $("#k12c").textContent = "~" + (co2 / 1000).toFixed(1) + " t";
  const ACREF = ACRE.toLocaleString("en-US", {minimumFractionDigits: 2});
  $("#f12w").textContent = `${fmt(mm)} mm × ${ACREF} × ${Math.round(pct * 100)}%`;
  $("#f12u").textContent = "your assumption, kg per acre";
  $("#f12e").textContent = `${fmtL(L).replace(" litres", " L")} × 9.81 × ${lift} m ÷ ${Math.round(eff * 100)}% ÷ 3.6M`;
  $("#f12c").textContent = `${fmt(Math.round(kwh))} kWh × 0.675 + ${urea} kg × 4.16`;
  $("#f12s").textContent = `per-acre result × ${fmt(farms)} farms`;
  $("#scale12").innerHTML = `<b>~${fmtL(L * farms).replace(" litres", " L")}</b> of water and <b>~${fmt(co2 * farms / 1000)} t CO₂e</b> saved every season`;
  stages();
}
["w12", "mm12", "lift12", "eff12", "urea12", "farms12"].forEach(id => $("#" + id).addEventListener("input", impact));
$("#reset12").onclick = () => { [["w12", 30], ["mm12", 1200], ["lift12", 30], ["eff12", 40], ["urea12", 25], ["farms12", 1000]].forEach(([id, v]) => $("#" + id).value = v); impact(); };
const SDG = [
  ["SDG 2", "Zero Hunger", "Aims at higher yields for small and marginal farmers (10–15% is our unproven estimate [E1]).", "Yield per acre, Kisan Mitra plots against control plots in the pilot.", "#DDA63A"],
  ["SDG 6", "Clean Water", "Less irrigation water, easing groundwater depletion (30–40% is our unproven estimate [E1]).", "Litres from pump hours × flow rate, or a flow meter.", "#26BDE2"],
  ["SDG 12", "Responsible Use", "Fertiliser only where the soil needs it: less waste and runoff.", "Kilograms of urea applied against usual practice.", "#BF8B2E"],
  ["SDG 13", "Climate Action", "Less pumping energy and fewer N₂O emissions from excess urea.", "kWh saved and kg CO₂e: the calculator now, metered data later.", "#3F7E44"],
  ["SDG 15", "Life on Land", "Aims to keep soil fertile (20–25% is our unproven estimate [E1]).", "Soil NPK trend checked against Soil Health Card lab tests.", "#56C02B"],
  ["SDG 7", "Clean Energy", "Every sensor node runs off-grid on solar power.", "Share of nodes on solar; grid kWh avoided.", "#FCC30B"],
  ["SDG 1 & 10", "Fair Access", "Lower input costs and Telugu voice/SMS advice for those usually left out.", "Input cost per acre; share of farmers reached by SMS or voice.", "#E5243B"],
];
const SDG_POS = [[650, 155, 155], [995, 245, 160], [1127, 592, 158], [960, 937, 160], [342, 937, 158], [168, 590, 157], [307, 248, 160]];   // circle centre and radius in the 1300 x 1105 picture, same order as SDG
$("#sdgChips").innerHTML = SDG.map((s, i) => { const [x, y, r] = SDG_POS[i]; return `<button class="sdgh" data-sdg="${i}" aria-pressed="false" aria-label="${s[0]} ${s[1]}" style="left:${x / 13}%;top:${y / 11.05}%;width:${r * 2 / 13}%;height:${r * 2 / 11.05}%"></button>`; }).join("");
$("#sdgChips").onclick = e => { const b = e.target.closest("[data-sdg]"); if (!b) return; $$("[data-sdg]").forEach(x => x.setAttribute("aria-pressed", String(x === b))); const s = SDG[+b.dataset.sdg]; $("#sdgDetail").innerHTML = tagSrc(`<div><b>${s[0]} · ${s[1]}:</b> ${s[2]} <b>How we would measure it:</b> ${s[3]}</div>`); };

/* ================= slide 7: business case + feasibility ================= */
const COST = [["NPK sensor", 5000], ["Solar panel + battery", 2000], ["LoRa / GSM module", 900], ["ESP32 controller", 600], ["DHT22 air sensor", 350], ["Moisture probes ×3", 250]];
let pump = "diesel";
function business() {
  const share = +$("#share13").value; $("#share13v").textContent = share === 1 ? "1 (own probe)" : share + " farms";
  const items = COST.map(([n, v]) => [n === "NPK sensor" && share > 1 ? `NPK sensor ÷ ${share}` : n, n === "NPK sensor" ? v / share : v]), total = items.reduce((a, x) => a + x[1], 0);
  $("#cost13").innerHTML = items.map(([n, v]) => `<div class="bar" style="grid-template-columns:290px 1fr 110px;font-size:25px"><span>${n}</span><div class="track" style="height:22px"><div class="fill" style="width:${v / 5000 * 100}%"></div></div><span class="val">${rs(v)}</span></div>`).join("");
  $("#total13").textContent = "~" + rs(total);
  const sv = pump === "diesel" ? [["Yield", 5200], ["Diesel", 6000], ["Fertiliser", 500]] : [["Yield", 5200], ["Fertiliser", 500]], per = sv.reduce((a, x) => a + x[1], 0);
  $("#sav13").innerHTML = sv.map(x => `${x[0]} <b>${rs(x[1])}</b>`).join(" + ") + ` = <b>${rs(per)}</b> per season. Our estimates [E4]. Chart: cumulative net savings per acre (₹).`;
  const W = 560, H = 250, L = 70, Rr = 14, T = 14, B = 40, N = 6, ymin = -total * 1.1, ymax = Math.max(per * N - total, 1000) * 1.05;
  const X = s => L + s / N * (W - L - Rr), Y = v => T + (1 - (v - ymin) / (ymax - ymin)) * (H - T - B), pts = Array.from({length: N + 1}, (_, s) => [s, -total + per * s]);
  let g = `<line x1="${L}" x2="${W - Rr}" y1="${Y(0)}" y2="${Y(0)}" stroke="#272525" stroke-width="2"/><text x="${L - 8}" y="${Y(0) + 6}" text-anchor="end" font-size="17" fill="#272525">₹0</text>`;
  for (let s = 0; s <= N; s++) g += `<text x="${X(s)}" y="${H - 16}" text-anchor="middle" font-size="17" fill="#5A5A6E">${s}</text>`;
  g += `<text x="${W - Rr}" y="${H - 1}" text-anchor="end" font-size="15" fill="#5A5A6E">seasons</text>`;
  g += `<polyline fill="none" stroke="#4950BC" stroke-width="4" points="${pts.map(p => X(p[0]) + "," + Y(p[1])).join(" ")}"/>` + pts.map(p => `<circle cx="${X(p[0])}" cy="${Y(p[1])}" r="5" fill="${p[1] >= 0 ? "#2E7D32" : "#B3321F"}"/>`).join("");
  const be = total / per; if (be <= N) g += `<circle cx="${X(be)}" cy="${Y(0)}" r="9" fill="#E9B04F" stroke="#272525" stroke-width="2"/>`;
  g += `<text x="${L - 8}" y="${Y(-total) + 6}" text-anchor="end" font-size="16" fill="#B3321F">−${Math.round(total / 100) / 10}k</text><text x="${L - 8}" y="${Y(per * N - total) + 6}" text-anchor="end" font-size="16" fill="#2E7D32">+${Math.round((per * N - total) / 100) / 10}k</text>`;
  $("#chart13").innerHTML = g; $("#chart13").setAttribute("viewBox", `0 0 ${W} ${H}`);
  dec($("#pay13"), be <= 1 ? "good" : be <= 2 ? "info" : "warn", `<b>Payback in ${be.toFixed(1)} season${be.toFixed(1) === "1.0" ? "" : "s"}</b>${be <= 1 ? "Positive within the first season. " : "Positive within " + Math.ceil(be) + " seasons. "}Cost ÷ saving: ${rs(total)} ÷ ${rs(per)}.`);
}
bind("share13", business); seg($("#pump13"), p => { pump = p; business(); });
const FEAS = [
  ["Technical", "w", "Feasible", "Working software prototype: AI engine, Telugu advice, SMS view and impact tracking already run. Built on proven methods (FAO-56, ICAR limits); works with any low-cost sensor."],
  ["Economic", "w", "Feasible", "~₹9,100 per field (~₹5,100 with a shared NPK probe). Saves ~₹5,700–11,700 per acre per season, so payback in 1–2 seasons (all our estimates [E4]). PM-KUSUM supports solar pumps [S13] and PMKSY pays 55% of micro-irrigation systems for small and marginal farmers [S14]; whether either could co-fund our kit has not been checked."],
  ["Operational", "w", "Feasible", "Installs in under an hour, solar so no wiring. Advice by app, SMS or voice, so no smartphone needed. FPO volunteers handle upkeep."],
  ["Social & environmental", "w", "Strong fit", "Telugu-first and built for small farmers. Cuts groundwater use, nitrogen runoff and emissions, with an e-waste take-back plan."],
  ["Risks", "n", "Managed", "Cheap NPK sensors drift → calibrate with Soil Health Card lab data. Weak network → edge AI + LoRa. Slow adoption → pilot results shown at FPO meetings."],
];
$("#feasChips").innerHTML = FEAS.map((f, i) => `<button class="chipb" data-feas="${i}" aria-pressed="${i === 0}">${f[0]} <span class="chip ${f[1]}" style="font-size:22px">${f[2]}</span></button>`).join("");
function showFeas(i) { $$("[data-feas]").forEach(x => x.setAttribute("aria-pressed", String(+x.dataset.feas === i))); $("#feasDetail").innerHTML = tagSrc(`<b>${FEAS[i][0]}:</b> ${FEAS[i][3]}`); }
$("#feasChips").onclick = e => { const b = e.target.closest("[data-feas]"); if (b) showFeas(+b.dataset.feas); };
showFeas(0); business(); impact();

/* ================= slide 8: scale + validation ================= */
function stages() {
  if (!IMP.L) return;
  const at = farms => `~${fmtL(IMP.L * farms).replace(" litres", " L")} water, ~${fmt(IMP.co2 * farms / 1000)} t CO₂e a season (est.)`;
  $("#stageT0").textContent = at(10); $("#stageT1").textContent = at(1000);
}
$$("[data-stage]").forEach(b => b.onclick = () => $$("[data-stage]").forEach(x => x.setAttribute("aria-pressed", String(x === b))));
function verdict() {
  const w = +$("#w16").value, f = +$("#f16").value, y = +$("#y16").value;
  $("#w16v").textContent = w + "%"; $("#f16v").textContent = f + "%"; $("#y16v").textContent = (y > 0 ? "+" : "") + y + "%";
  const c = [["Water ≥25%", w >= 25], ["Fertiliser ≥15%", f >= 15], ["Yield kept", y >= 0]], ok = c.filter(x => x[1]).length;
  dec($("#verdict16"), ok === 3 ? "good" : ok === 2 ? "info" : "warn", `<b style="font-size:28px;margin:0">${ok === 3 ? "All three criteria met" : ok + " of 3 criteria met"}</b>` + c.map(x => `${x[1] ? "✓" : "✗"} ${x[0]}`).join(" · "));
}
["w16", "f16", "y16"].forEach(id => $("#" + id).addEventListener("input", verdict)); verdict();

/* ================= start ================= */
buildOverview(); applyScen("dry");
if ("speechSynthesis" in window) speechSynthesis.getVoices();
const h = parseInt(location.hash.slice(1), 10); go(Number.isFinite(h) ? h - 1 : 0, true);
addEventListener("hashchange", () => { const n = parseInt(location.hash.slice(1), 10); if (Number.isFinite(n) && n - 1 !== cur) go(n - 1, true); });

/* ================= sources and validation ================= */
const SRCD = window.__SOURCES, SBY = {};
[...SRCD.sources, ...SRCD.estimates].forEach(x => SBY[x.id] = x);
const stOf = x => x.status || "est";
function renderSources() {
  const meta = x => `<div class="meta">${esc(x.publisher)} · ${esc(x.date)}</div>`;
  const items = SRCD.sources.map(s => `<div class="srcitem" id="si-${s.id}"><div class="top"><span class="id">${s.id}</span><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a><span class="badge"><i class="dot ${s.status}"></i>${esc(SRCD.statuses[s.status])}</span></div>${meta(s)}<p><b>Supports:</b> ${esc(s.backs)}</p><p><b>What we checked:</b> ${esc(s.checked)}</p><div class="url">${esc(s.url)}</div></div>`).join("");
  const ests = SRCD.estimates.map(e => `<div class="srcitem" id="si-${e.id}"><div class="top"><span class="id">${e.id}</span><b>${esc(e.claim)}</b><span class="badge"><i class="dot est"></i>${esc(SRCD.statuses.est)}</span></div><p><b>Plan:</b> ${esc(e.plan)}</p></div>`).join("");
  $("#srcwrap").innerHTML = `<button class="srcclose" id="srcclose">Close (Esc)</button><h2>Sources and how we checked them</h2><p>Checked ${esc(SRCD.checked)}. Every figure on the slides is either tied to one of these sources or labelled as our estimate.</p>
  <h3>How we validated each source</h3><ol>${SRCD.method.map(m => `<li>${esc(m)}</li>`).join("")}</ol>
  <div class="legend2">${Object.entries(SRCD.statuses).map(([k, v]) => `<span><i class="dot ${k}"></i>${esc(v)}</span>`).join("")}</div>
  <h3>Sources</h3>${items}<h3>Numbers with no published source</h3>${ests}`;
  $("#srcclose").onclick = () => toggle($("#srcpanel"), false);
}
function openSources(id) {
  toggle($("#srcpanel"), true);
  $$(".srcitem.hl").forEach(e => e.classList.remove("hl"));
  const el = id && document.getElementById("si-" + id);
  if (el) { el.classList.add("hl"); el.scrollIntoView({block: "center"}); } else $("#srcpanel").scrollTop = 0;
}
renderSources();
slides.forEach((s, i) => {
  const ids = [...SRCD.sources, ...SRCD.estimates].filter(x => (x.slides || []).includes(i + 1)).map(x => x.id);
  if (!ids.length) return;
  const bar = document.createElement("div"); bar.className = "srcbar";
  bar.innerHTML = `<b>Sources:</b>` + ids.map(id => { const x = SBY[id]; return `<button class="srcchip" data-src="${id}" title="${esc(x.title || x.claim)}"><i class="dot ${stOf(x)}"></i>${id}</button>`; }).join("") + `<span style="margin-left:4px">· press S</span>`;
  s.appendChild(bar);
});
document.addEventListener("click", e => { const c = e.target.closest("[data-src]"); if (c) openSources(c.dataset.src); });
})();
