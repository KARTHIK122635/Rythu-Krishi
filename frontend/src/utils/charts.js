import { pad2 } from "./format.js";
import { clockAt, isWeatherLive, weatherSeries } from "./simulation.js";

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function renderMoistureChartSvg(D, sim) {
  const irr = D && D.decision ? D.decision.irrigation : null;
  if (!irr || !irr.trajectory || !irr.trajectory.length) {
    return {
      svg: `<text x="20" y="42" fill="var(--muted)" font-size="13">No trajectory: sensor readings missing, stale, or faulty.</text>`,
      facts: [],
    };
  }
  const W = 640, H = 270, L = 40, R = 14, T = 12, B = 46;
  const tr = irr.trajectory.map(p => ({ t: sim.t + p.hour, v: p.moisture, rain: p.rain_mm }));
  const withA = irr.trajectory_with_irrigation && irr.trajectory_with_irrigation.map(p => ({ t: sim.t + p.hour, v: p.moisture }));
  const refill = irr.refill_point, fc = irr.field_capacity, crit = irr.critical_point;
  const x0 = sim.t - 24, x1 = sim.t + 72;
  const ymin = Math.max(0, Math.min(crit - 4, ...sim.hist.map(p => p.v), ...tr.map(p => p.v)) - 2);
  const ymax = Math.max(fc + 3, ...sim.hist.map(p => p.v));
  const X = t => L + (t - x0) / (x1 - x0) * (W - L - R);
  const Y = v => T + (1 - (v - ymin) / (ymax - ymin)) * (H - T - B);
  const path = pts => pts.map((p, i) => (i ? "L" : "M") + X(p.t).toFixed(1) + "," + Y(p.v).toFixed(1)).join("");
  const mono = `font-family="IBM Plex Mono, monospace"`;
  let s = "";
  for (let v = Math.ceil(ymin / 5) * 5; v <= ymax; v += 5) {
    s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/>`;
    s += `<text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)" ${mono}>${v}%</text>`;
  }
  s += `<rect x="${L}" width="${W - L - R}" y="${Y(fc)}" height="${Y(refill) - Y(fc)}" fill="var(--good-bg)" opacity=".85"/>`;
  s += `<line x1="${L}" x2="${W - R}" y1="${Y(refill)}" y2="${Y(refill)}" stroke="var(--good)" stroke-dasharray="5 4"/>`;
  s += `<text x="${W - R - 4}" y="${Y(refill) - 5}" text-anchor="end" font-size="11" fill="var(--good)">refill point ${refill}%</text>`;
  s += `<line x1="${L}" x2="${W - R}" y1="${Y(crit)}" y2="${Y(crit)}" stroke="var(--bad)" stroke-dasharray="2 4"/>`;
  s += `<text x="${W - R - 4}" y="${Y(crit) - 5}" text-anchor="end" font-size="11" fill="var(--bad)">stress ${crit}%</text>`;
  const base = H - B;
  tr.forEach((p, i) => {
    if (i > 0 && p.rain > 0) {
      const bh = Math.min(30, p.rain * 4);
      s += `<rect x="${X(p.t - 1)}" y="${base - bh}" width="${Math.max(2, X(p.t) - X(p.t - 1) - 0.5)}" height="${bh}" fill="var(--water)" opacity=".35"/>`;
    }
  });
  for (let h = -24; h <= 72; h += 24) {
    const xx = X(sim.t + h);
    s += `<line x1="${xx}" x2="${xx}" y1="${T}" y2="${base}" stroke="var(--line)"/>`;
    s += `<text x="${xx}" y="${base + 16}" text-anchor="${h === 72 ? "end" : h === -24 ? "start" : "middle"}" font-size="11" fill="var(--muted)" ${mono}>${h === 0 ? "now" : (h > 0 ? "+" : "") + h + " h"}</text>`;
  }
  s += `<line x1="${X(sim.t)}" x2="${X(sim.t)}" y1="${T}" y2="${base}" stroke="var(--ink)" stroke-width="1.5"/>`;
  const cur = tr[0].v;
  const hist = sim.hist.filter(p => p.t >= x0);
  s += `<path d="${path(hist.concat([{ t: sim.t, v: cur }]))}" fill="none" stroke="var(--ink)" stroke-width="2.4" stroke-linejoin="round"/>`;
  s += `<path d="${path(tr)}" fill="none" stroke="var(--water)" stroke-width="2" stroke-dasharray="6 5" opacity=".75"/>`;
  if (withA) {
    s += `<path d="${path(withA)}" fill="none" stroke="var(--leaf)" stroke-width="2.6"/>`;
    const at = sim.t + irr.start_in_hours;
    s += `<circle cx="${X(at)}" cy="${Y(tr[irr.start_in_hours].v)}" r="5" fill="var(--leaf)"/>`;
    s += `<text x="${Math.min(X(at) + 8, W - R - 110)}" y="${T + 14}" font-size="11.5" fill="var(--leaf)" font-weight="600">irrigate ${Math.round(irr.net_mm)} mm</text>`;
  }
  s += `<circle cx="${X(sim.t)}" cy="${Y(cur)}" r="5" fill="var(--ink)"/>`;
  s += `<text x="${L}" y="${H - 8}" font-size="11" fill="var(--muted)">Soil moisture (% by volume) · past 24 h and next 72 h</text>`;
  const hrs = irr.hours_to_refill;
  return {
    svg: s,
    facts: [
      ["Water use today", irr.water_use_mm_day.toFixed(1) + " mm"],
      ["Next 24 h change", ((tr[24].v - tr[0].v) >= 0 ? "+" : "") + (tr[24].v - tr[0].v).toFixed(1) + " %"],
      ["Hits refill point", hrs == null ? "not in 72 h" : "in " + hrs + " h"],
    ],
  };
}

export function renderWeatherChartSvg(sim) {
  const w = weatherSeries(sim);
  const W = 640, H = 230, L = 38, R = 40, T = 14, B = 34;
  const tmin = Math.floor(Math.min(...w.temp) - 1);
  const tmax = Math.ceil(Math.max(...w.temp) + 1);
  const rmax = Math.max(4, Math.ceil(Math.max(...w.rain)));
  const X = h => L + h / 72 * (W - L - R);
  const YT = v => T + (1 - (v - tmin) / (tmax - tmin)) * (H - T - B);
  const YR = v => (H - B) - v / rmax * (H - T - B) * 0.55;
  const mono = `font-family="IBM Plex Mono, monospace"`;
  let g = "";
  for (let v = Math.ceil(tmin / 2) * 2; v <= tmax; v += 2) {
    g += `<line x1="${L}" x2="${W - R}" y1="${YT(v)}" y2="${YT(v)}" stroke="var(--line)"/>`;
    g += `<text x="${L - 6}" y="${YT(v) + 4}" text-anchor="end" font-size="11" fill="var(--soil)" ${mono}>${v}°</text>`;
  }
  for (let v = 0; v <= rmax; v += Math.max(1, Math.round(rmax / 3))) {
    g += `<text x="${W - R + 6}" y="${YR(v) + 4}" font-size="11" fill="var(--water)" ${mono}>${v}</text>`;
  }
  g += `<text x="${W - R + 6}" y="${T + 2}" font-size="10.5" fill="var(--water)">mm/h</text>`;
  for (let h = 0; h <= 72; h++) {
    const d = clockAt(sim, sim.t + h);
    if (d.getHours() === 0 && h > 0) {
      g += `<line x1="${X(h)}" x2="${X(h)}" y1="${T}" y2="${H - B}" stroke="var(--muted)" stroke-dasharray="3 4" opacity=".6"/>`;
      g += `<text x="${X(h) + 4}" y="${H - B + 14}" font-size="11" fill="var(--muted)">${WD[d.getDay()]} ${d.getDate()}</text>`;
    }
  }
  for (let h = 0; h <= 72; h += 12) {
    const d = clockAt(sim, sim.t + h);
    g += `<text x="${X(h)}" y="${H - 6}" text-anchor="${h === 72 ? "end" : h === 0 ? "start" : "middle"}" font-size="11" fill="var(--muted)" ${mono}>${h === 0 ? "now" : pad2(d.getHours()) + ":00"}</text>`;
  }
  const bw = Math.max(2, (W - L - R) / 72 - 1);
  w.rain.forEach((r, h) => {
    if (r > 0) {
      const y = YR(r);
      g += `<rect x="${X(h)}" y="${y}" width="${bw}" height="${H - B - y}" fill="var(--water)" opacity=".5"/>`;
    }
  });
  g += `<path d="${w.temp.map((v, h) => (h ? "L" : "M") + X(h).toFixed(1) + "," + YT(v).toFixed(1)).join("")}" fill="none" stroke="var(--soil)" stroke-width="2.4" stroke-linejoin="round"/>`;
  g += `<line x1="${X(0)}" x2="${X(0)}" y1="${T}" y2="${H - B}" stroke="var(--ink)" stroke-width="1.5"/>`;
  const hi = w.temp.indexOf(Math.max(...w.temp));
  g += `<circle cx="${X(hi)}" cy="${YT(w.temp[hi])}" r="4" fill="var(--soil)"/>`;
  g += `<text x="${X(hi)}" y="${YT(w.temp[hi]) - 8}" text-anchor="middle" font-size="11" fill="var(--soil)" font-weight="600">${w.temp[hi].toFixed(0)}°</text>`;

  const days = {};
  w.temp.forEach((v, h) => {
    const d = clockAt(sim, sim.t + h), k = d.toDateString();
    days[k] = days[k] || { d, t: [], r: 0, p: 0 };
    days[k].t.push(v);
    days[k].r += w.rain[h];
    if (w.prob) days[k].p = Math.max(days[k].p, w.prob[h]);
  });
  const live = isWeatherLive(sim);
  const imdCat = d => {
    if (!sim.wx.live || !sim.wx.live.daily) return "";
    const key = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const f = sim.wx.live.daily.find(x => x.date === key);
    return f ? f.imd_category : "beyond bulletin";
  };
  const dayTiles = Object.values(days).slice(0, 3).map((x, i) => ({
    label: i === 0 ? "Today (rest)" : WD[x.d.getDay()] + " " + x.d.getDate(),
    tmax: Math.round(Math.max(...x.t)),
    tmin: Math.round(Math.min(...x.t)),
    rain: x.r.toFixed(1),
    prob: w.prob ? Math.round(x.p) : null,
    imd: live && sim.wx.mode === "imd" ? imdCat(x.d) : null,
  }));
  return { svg: g, dayTiles };
}
