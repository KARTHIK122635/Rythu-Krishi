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


def build() -> Path:
    P = ROOT / "presentation"
    console = (ROOT / "dist" / "kisan-mitra-console.html")
    if not console.exists():
        build_standalone.build()
    slides = (P / "slides.html").read_text()
    slides = slides.replace("__IMG_COVER__", data_uri(P / "assets" / "cover.jpg"))
    slides = slides.replace("__IMG_SDG__", data_uri(P / "assets" / "sdg.jpg"))
    html = (P / "deck.html").read_text()
    parts = {
        "/*__CSS__*/": (P / "deck.css").read_text(),
        "<!--__SLIDES__-->": slides,
        "/*__KMLOCAL__*/": build_standalone.km_local_js(),
        "/*__DECKJS__*/": (P / "deck.js").read_text(),
        '/*__CONSOLE__*/ ""': js_string(console.read_text()),
    }
    for k, v in parts.items():
        assert k in html, k
        html = html.replace(k, v, 1)
    assert not re.search(r"__[A-Z_]+__", html.replace("__CONSOLE__", "")), "unreplaced placeholder"
    out = ROOT / "dist" / "kisan-mitra-presentation.html"
    out.write_text(html)
    return out


if __name__ == "__main__":
    p = build()
    print(f"wrote {p} ({p.stat().st_size / 1024:.0f} KB)")
