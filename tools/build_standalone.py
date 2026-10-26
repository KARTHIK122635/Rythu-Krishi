"""Build dist/kisan-mitra-console.html: the console plus an in-browser port of the engine, in ONE file.

    python tools/build_standalone.py

The page works by double-clicking it (no Python server). Only the optional live forecast needs internet.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.crops import CROPS          # noqa: E402
from app.imd import RAIN_CLASSES     # noqa: E402

NOTE = ("Standalone file: decisions are computed in your browser by a JavaScript port of the Python engine "
        "(parity-tested). ")


def crops_payload() -> dict:
    return {k: {**v, "npk_band": {st: {n: list(b) for n, b in bands.items()} for st, bands in v["npk_band"].items()}}
            for k, v in CROPS.items()}


def km_local_js() -> str:
    """frontend/km-local.js with the crop table and IMD classes injected."""
    js = (ROOT / "frontend" / "km-local.js").read_text()
    for marker, value in (("/*__CROPS__*/ null", crops_payload()), ("/*__RAIN_CLASSES__*/ null", RAIN_CLASSES)):
        assert marker in js, marker
        js = js.replace(marker, json.dumps(value, ensure_ascii=False))
    assert "</script" not in js
    return js


def build() -> Path:
    js = km_local_js()
    html = (ROOT / "frontend" / "index.html").read_text()
    first = html.index("<script>")
    html = html[:first] + "<script>\n" + js + "\n</script>\n" + html[first:]
    assert '<p class="foot">Sensor data is simulated.' in html
    html = html.replace('<p class="foot">Sensor data is simulated.', '<p class="foot">' + NOTE + "Sensor data is simulated.", 1)
    out = ROOT / "dist" / "kisan-mitra-console.html"
    out.write_text(html)
    return out


if __name__ == "__main__":
    p = build()
    print(f"wrote {p} ({p.stat().st_size / 1024:.0f} KB)")
