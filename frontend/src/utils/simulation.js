import { isoLocal } from "./format.js";

export const ACRE_M2 = 4047;
export const HA_PER_ACRE = 0.4047;
export const OFFSETS = [0.6, -0.4, -0.2];
export const STAGE_KEYS = ["initial", "development", "mid", "late"];

export const SCENARIOS = [
  { id: "normal", name: "Normal day", te: "సాధారణం", f: b => ({ theta: b.refill + 6, N: b.N[0] + 30, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 32, rain: null, fault: false }) },
  { id: "dry", name: "Dry spell", te: "ఎండ కాలం", f: b => ({ theta: b.refill + 1.8, N: b.N[0] + 25, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 35, rain: null, fault: false }) },
  { id: "rain", name: "Rain coming", te: "వర్షం వస్తోంది", f: b => ({ theta: b.refill + 1.8, N: b.N[0] + 25, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 33, rain: { rel: 10, mm: 24, dur: 5 }, fault: false }) },
  { id: "lowN", name: "Low nitrogen", te: "నత్రజని తక్కువ", f: b => ({ theta: b.refill + 6, N: b.N[0] - 60, P: b.P[0] - 6, K: b.K[0] + 30, tmax: 32, rain: null, fault: false }) },
  { id: "lowNrain", name: "Low N + heavy rain", te: "నత్రజని తక్కువ + భారీ వర్షం", f: b => ({ theta: b.refill + 6, N: b.N[0] - 60, P: b.P[0] + 6, K: b.K[0] + 30, tmax: 30, rain: { rel: 14, mm: 40, dur: 6 }, fault: false }) },
  { id: "fault", name: "Faulty sensor", te: "సెన్సార్ లోపం", f: b => ({ theta: b.refill + 5, N: b.N[0] + 25, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 32, rain: null, fault: true }) },
  { id: "crit", name: "Critical dry", te: "తీవ్రమైన ఎండ", f: b => ({ theta: b.crit - 0.6, N: b.N[0] + 20, P: b.P[0] + 8, K: b.K[0] + 40, tmax: 37, rain: null, fault: false }) },
];

export const nz = (t, i) => ((((Math.sin(t * 12.9898 + i * 78.233) * 43758.5453) % 1) + 1) % 1 - 0.5) * 0.6;

export function stageIdx(crops, crop, day) {
  const c = crops[crop];
  if (!c) return 1;
  const f = day / c.season_days;
  return f < 0.17 ? 0 : f < 0.45 ? 1 : f < 0.75 ? 2 : 3;
}

export function bandFor(crops, crop, day) {
  const c = crops[crop];
  const st = STAGE_KEYS[stageIdx(crops, crop, day)];
  const b = c.npk_band[st];
  return {
    N: b.N,
    P: b.P,
    K: b.K,
    refill: c.refill_point,
    fc: c.field_capacity,
    crit: c.wilting_point + 0.3 * (c.refill_point - c.wilting_point),
  };
}

export function clockAt(sim, h) {
  return new Date(sim.startDate.getTime() + h * 3600e3);
}

export function probeReadings(sim) {
  const vals = sim.hist.slice(-5).map(p => ({ t: p.t, v: p.v })).concat([{ t: sim.t, v: sim.theta }]);
  return [0, 1, 2].map(i => ({
    id: "P" + (i + 1),
    readings: vals.map(p => +((sim.fault && i === 1) ? 2.0 + Math.abs(nz(p.t, i)) : p.v + OFFSETS[i] + nz(p.t, i)).toFixed(2)),
  }));
}

export function isWeatherLive(sim) {
  return sim.wx.mode !== "sim" && Boolean(sim.wx.live);
}

export function liveSlice(sim, key) {
  const a = sim.wx.live[key] || [];
  const o = sim.t;
  const out = a.slice(o, o + 72);
  while (out.length < 72) out.push(key === "temp_c_hourly" ? (out[out.length - 1] ?? 25) : 0);
  return out;
}

export function rainHourly(sim) {
  if (isWeatherLive(sim)) return liveSlice(sim, "rain_mm_hourly");
  const out = new Array(72).fill(0);
  const r = sim.rain;
  if (!r) return out;
  for (let h = 0; h < 72; h++) {
    const a = sim.t + h;
    if (a >= r.at && a < r.at + r.dur) out[h] = r.mm / r.dur;
  }
  return out;
}

export function simTemp(sim, absHour) {
  const hod = clockAt(sim, absHour).getHours();
  const tmin = sim.tmax - 9;
  return tmin + (sim.tmax - tmin) * Math.max(0, Math.sin(Math.PI * (hod - 6) / 14));
}

export function weatherSeries(sim) {
  const rain = rainHourly(sim);
  const live = isWeatherLive(sim);
  const temp = live ? liveSlice(sim, "temp_c_hourly") : Array.from({ length: 72 }, (_, h) => simTemp(sim, sim.t + h));
  const prob = live && sim.wx.live.precip_prob ? liveSlice(sim, "precip_prob") : null;
  return { temp, rain, prob };
}

export function weatherForRequest(sim) {
  if (!isWeatherLive(sim)) {
    return {
      start: isoLocal(clockAt(sim, sim.t)),
      tmax: [sim.tmax, sim.tmax, sim.tmax],
      tmin: [sim.tmax - 9, sim.tmax - 9, sim.tmax - 9],
      rain_mm_hourly: rainHourly(sim),
    };
  }
  const w = weatherSeries(sim);
  const win = k => w.temp.slice(k * 24, k * 24 + 24);
  const L = sim.wx.live;
  return {
    source: {
      name: L.source,
      location: L.location,
      fetched_at: sim.wx.mode === "imd" ? null : L.fetched_at,
    },
    start: isoLocal(clockAt(sim, sim.t)),
    rain_upper_mm_hourly: L.rain_upper_mm_hourly ? liveSlice(sim, "rain_upper_mm_hourly") : undefined,
    tmax: [0, 1, 2].map(k => Math.max(...win(k))),
    tmin: [0, 1, 2].map(k => Math.min(...win(k))),
    rain_mm_hourly: w.rain,
  };
}

export function buildPacketLine(sim) {
  const ps = probeReadings(sim);
  const d = clockAt(sim, sim.t);
  const p2 = n => String(n).padStart(2, "0");
  return JSON.stringify({
    node: "KM-01 (DEMO)",
    ts: `${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`,
    m: ps.map(p => p.readings[p.readings.length - 1]),
    n: Math.round(sim.N),
    p: Math.round(sim.P),
    k: Math.round(sim.K),
    bat: +sim.bat.toFixed(2),
    rssi: -90 - Math.round(Math.abs(nz(sim.t, 5)) * 20),
  });
}

export function seedHistory(sim) {
  let th = sim.theta;
  const back = [];
  for (let i = 0; i < 24; i++) {
    const hod = clockAt(sim, sim.t - i).getHours();
    th += 0.05 + 0.5 * Math.max(0, Math.sin(Math.PI * (hod - 6) / 12)) * 0.5;
    back.push({ t: sim.t - i - 1, v: Math.min(46, th) });
  }
  sim.hist = back.reverse();
  sim.feed = [buildPacketLine(sim)];
}
