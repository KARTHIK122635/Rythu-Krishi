"""Build dist/kisan-mitra-presentation.html: the interactive pitch deck in ONE file.

    python tools/build_standalone.py && python tools/build_presentation.py

Eight slides distilled from the 17 of Kisan_Mitra_Final_Pitch.pptx. Interactive widgets run on the in-browser engine port
(frontend/km-local.js), and the full console is embedded for the live demo.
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

def data_uri(path: Path) -> str:
    return "data:image/jpeg;base64," + base64.b64encode(path.read_bytes()).decode()


def js_string(s: str) -> str:
    return json.dumps(s, ensure_ascii=False).replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def sources_markdown() -> str:
    d = json.loads((ROOT / "presentation" / "sources.json").read_text(encoding="utf-8"))
    st = d["statuses"]
    out = [f"# Sources and validation\n\nChecked {d['checked']}. Generated from `presentation/sources.json` by `tools/build_presentation.py`; the same list is shown in the presentation (key **S**).\n", "## How each source was checked\n"]
    out += [f"{i}. {m}" for i, m in enumerate(d["method"], 1)]
    out += ["", "## Sources\n", "| ID | Source | Publisher, date | Supports | What we checked | Status |", "|---|---|---|---|---|---|"]
    for s in d["sources"]:
        row = [s["id"], f"[{s['title']}]({s['url']})", f"{s['publisher']}, {s['date']}", s["backs"], s["checked"], st[s["status"]]]
        out.append("| " + " | ".join(c.replace("|", "/") for c in row) + " |")
    out += ["", "## Numbers with no published source (our estimates)\n", "| ID | Claim | Plan |", "|---|---|---|"]
    out += [f"| {e['id']} | {e['claim']} | {e['plan']} |" for e in d["estimates"]]
    return "\n".join(out) + "\n"


def build() -> Path:
    P = ROOT / "presentation"
    console = (ROOT / "dist" / "kisan-mitra-console.html")
    if not console.exists():
        build_standalone.build()
    slides = (P / "slides.html").read_text(encoding="utf-8")
    slides = slides.replace("__IMG_COVER__", data_uri(P / "assets" / "cover.jpg"))
    slides = slides.replace("__IMG_SDG__", data_uri(P / "assets" / "sdg.jpg"))
    html = (P / "deck.html").read_text(encoding="utf-8")
    parts = {
        "/*__CSS__*/": (P / "deck.css").read_text(encoding="utf-8"),
        "<!--__SLIDES__-->": slides,
        "/*__KMLOCAL__*/": build_standalone.km_local_js(),
        "/*__DECKJS__*/": (P / "deck.js").read_text(encoding="utf-8"),
        '/*__CONSOLE__*/ ""': js_string(console.read_text(encoding="utf-8")),
        '/*__SOURCES__*/ {}': json.dumps(json.loads((P / "sources.json").read_text(encoding="utf-8")), ensure_ascii=False).replace("</", "<\\/"),
    }
    for k, v in parts.items():
        assert k in html, k
        html = html.replace(k, v, 1)
    assert not re.search(r"__[A-Z_]+__", html.replace("__CONSOLE__", "").replace("__SOURCES__", "")), "unreplaced placeholder"
    out = ROOT / "dist" / "kisan-mitra-presentation.html"
    out.write_text(html, encoding="utf-8")
    (ROOT / "docs").mkdir(exist_ok=True)
    (ROOT / "docs" / "SOURCES.md").write_text(sources_markdown(), encoding="utf-8")
    return out


if __name__ == "__main__":
    p = build()
    print(f"wrote {p} ({p.stat().st_size / 1024:.0f} KB)")
