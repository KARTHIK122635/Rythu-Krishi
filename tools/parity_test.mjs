// Compare the in-browser JS engine with the Python engine on identical inputs.
//   python tools/gen_parity_cases.py /tmp/cases.json && node tools/parity_test.mjs /tmp/cases.json
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const built = fs.readFileSync(path.join(root, "dist", "kisan-mitra-console.html"), "utf8");
const js = built.slice(built.indexOf("<script>") + 8, built.indexOf("</script>"));   // the injected km-local.js
globalThis.window = globalThis;
vm.runInThisContext(js);
const cases = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));

let bad = 0, checked = 0;
const diffs = [];
function cmp(a, b, p) {
  checked++;
  if (typeof a === "number" && typeof b === "number") {
    // Hourly temperatures are rounded to 0.1 C. When the exact value is a decimal tie (e.g. 26.15), Python's and
    // JavaScript's sin() can differ in the last bit and round to neighbouring tenths. Accept one tenth there only.
    const tol = /temp_c_hourly\.\d+$/.test(p) ? 0.1 + 1e-9 : 1e-9;
    if (Math.abs(a - b) > tol) diffs.push(`${p}: js=${a} py=${b}`);
    return;
  }
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") { if (a !== b) diffs.push(`${p}: js=${JSON.stringify(a)} py=${JSON.stringify(b)}`); return; }
  const ka = Object.keys(a), kb = Object.keys(b);
  for (const k of new Set([...ka, ...kb])) {
    if (!(k in a)) diffs.push(`${p}.${k}: missing in js`); else if (!(k in b)) diffs.push(`${p}.${k}: missing in py`); else cmp(a[k], b[k], `${p}.${k}`);
  }
}

for (const [i, c] of cases.advice.entries()) {
  const r = await window.fetch("/api/advice", {method: "POST", body: JSON.stringify(c.request)});
  const got = await r.json();
  const before = diffs.length;
  cmp(got, c.expected, `case${i}`);
  if (diffs.length > before) bad++;
}
for (const [i, c] of cases.imd.entries()) {
  const [y, m, d, h] = c.start.match(/\d+/g).map(Number);
  const got = window.KMLocal.forecastFromImd(c.location, c.days, new Date(y, m - 1, d, h), "2026-10-26");
  const before = diffs.length;
  const {fetched_at: _a, ...g} = got, {fetched_at: _b, ...e} = c.expected;
  cmp(g, e, `imd${i}`);
  if (diffs.length > before) bad++;
}
for (const k of cases.classes) { if (window.KMLocal.classifyRain(k.mm).label !== k.label) { diffs.push(`class ${k.mm}`); bad++; } }

console.log(`${cases.advice.length} advice + ${cases.imd.length} IMD + ${cases.classes.length} class cases, ${checked} values compared, ${bad} cases differ`);
if (diffs.length) { console.log(diffs.slice(0, 25).join("\n")); process.exit(1); }
