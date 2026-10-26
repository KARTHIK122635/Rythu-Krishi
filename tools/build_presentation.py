"""Build dist/kisan-mitra-presentation.html: the interactive pitch deck in ONE file.

    python tools/build_standalone.py && python tools/build_presentation.py

Eight slides distilled from the 17 of Kisan_Mitra_Final_Pitch.pptx. Interactive widgets run on the in-browser engine port
(frontend/km-local.js), and the full console is embedded for the live demo. Speaker notes come from
presentation/reference_notes.json (the original deck's notes) plus an "Interactive:" line per slide.
"""
from __future__ import annotations

import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build_standalone  # noqa: E402

# New slide -> original slides of Kisan_Mitra_Final_Pitch.pptx whose speaker notes it carries.
MERGED = {1: [1], 2: [2, 3], 3: [4, 5], 4: [6, 9, 10], 5: [7, 8], 6: [11, 12], 7: [13, 14], 8: [15, 16, 17]}
HINTS = {
    1: "Interactive deck, 8 slides: Right/Left arrows (or the on-screen buttons) to move, O for the overview, N for these notes, C for the full live console, F for full screen.",
    2: "Interactive: tap each challenge card to see how the figure should be sourced; drag the farm-size slider to turn '30% over-use' into litres. 86% counts up as the slide opens. The solution column merges the original 'Our Solution' slide.",
    3: "Interactive: tap any item in the five layers to see what exists today. The symbols show working, partial or planned. IMD's official API needs credentials, so weather is live from Open-Meteo or entered by hand from the IMD bulletin. The three AI models (original slide 5) are the items in layer 3.",
    4: "Interactive: a miniature of the real console on the same engine. Pick a scenario, drag the sliders, flip Telugu / English / SMS, press Listen, tap Done (the field updates). Press C for the full console. Also covers the original 'What the farmer gets' and 'Smart, offline and trustworthy AI' slides: exact action, the why, no smartphone needed, Done/Skip feedback; Bhashini voice and edge AI on the ESP32 are planned (browser voice and an offline-capable engine work today).",
    5: "Interactive: use the three tabs. Irrigation: drag the rain slider; below 8 mm the engine still says irrigate, at 8 mm or more it says skip (the ~91,000 L is the usual 45 mm schedule on half an acre). Nutrient: lower the nitrogen, then add rain; at 15 mm in 48 h the advice flips from apply to wait. Sensor health: break probe P2 and watch it get excluded.",
    6: "Interactive: change the assumptions; the defaults reproduce 14.6 lakh L, ~25 kg urea, ~300 kWh and ~0.3 t CO2e per acre. Energy = litres x 9.81 x lift / pump efficiency / 3.6 million; CO2e = kWh x 0.71 + urea x 4.16 kg per kg (the 104 kg for 25 kg of urea in the working above). Slide the farm count for totals at scale. Tap a goal for how we would measure it.",
    7: "Interactive: slide the number of farms sharing one NPK probe and flip diesel / free power; the chart marks the payback point. Tap a feasibility front for its assessment.",
    8: "Interactive: tap a stage (the totals come from the impact calculator on slide 6; no state-level farm count is invented). Enter measured pilot results in the checker to test the three success criteria. 'Try the live demo' opens the full console inside this file, offline; the link on the original closing slide pointed to an older prototype and is replaced.",
}


def notes() -> list:
    ref = json.loads((ROOT / "presentation" / "reference_notes.json").read_text())
    out = []
    for n, olds in MERGED.items():
        blocks = []
        for o in olds:
            t = ref.get(str(o), "")
            t = "\n".join(l for l in t.splitlines() if l.strip() not in ("1.7.2013", "‹#›")).strip()
            if t:
                blocks.append((f"[Original slide {o}] " if len(olds) > 1 else "") + t)
        out.append("\n\n".join(blocks + [HINTS[n]]))
    return out


def data_uri(path: Path) -> str:
    return "data:image/jpeg;base64," + base64.b64encode(path.read_bytes()).decode()


def js_string(s: str) -> str:
    return json.dumps(s, ensure_ascii=False).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def build() -> Path:
    P = ROOT / "presentation"
    console = (ROOT / "dist" / "kisan-mitra-console.html")
    if not console.exists():
        build_standalone.build()
    slides = (P / "slides.html").read_text()
    slides = slides.replace("__IMG_COVER__", data_uri(P / "assets" / "cover.jpg"))
    html = (P / "deck.html").read_text()
    parts = {
        "/*__CSS__*/": (P / "deck.css").read_text(),
        "<!--__SLIDES__-->": slides,
        "/*__KMLOCAL__*/": build_standalone.km_local_js(),
        "/*__DECKJS__*/": (P / "deck.js").read_text(),
        '/*__NOTES__*/ []': json.dumps(notes(), ensure_ascii=False).replace("</", "<\\/"),
        '/*__CONSOLE__*/ ""': js_string(console.read_text()),
    }
    for k, v in parts.items():
        assert k in html, k
        html = html.replace(k, v, 1)
    assert not re.search(r"__[A-Z_]+__", html.replace("__NOTES__", "").replace("__CONSOLE__", "")), "unreplaced placeholder"
    out = ROOT / "dist" / "kisan-mitra-presentation.html"
    out.write_text(html)
    return out


if __name__ == "__main__":
    p = build()
    print(f"wrote {p} ({p.stat().st_size / 1024:.0f} KB)")
