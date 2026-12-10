"""Build dist/kisan-mitra-console.html: the dual-mode console plus an in-browser port of the engine, in ONE file.

    python tools/build_standalone.py

The page works by double-clicking it (no Python server). Only the optional live forecast needs internet.
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.crops import CROPS          # noqa: E402
from app.imd import RAIN_CLASSES     # noqa: E402

FRONTEND = ROOT / "frontend"
SRC_DIR = FRONTEND / "src"

IMPORT_RE = re.compile(r'^\s*import\s+\{([^}]+)\}\s+from\s+"([^"]+)";\s*$', re.MULTILINE)
EXPORT_DECL_RE = re.compile(r'^\s*export\s+(?=(?:async\s+)?function\b|const\b)', re.MULTILINE)
EXPORT_NAME_RE = re.compile(r'^\s*export\s+(?:async\s+function|function|const)\s+([A-Za-z0-9_]+)', re.MULTILINE)


def crops_payload() -> dict:
    return {k: {**v, "npk_band": {st: {n: list(b) for n, b in bands.items()} for st, bands in v["npk_band"].items()}}
            for k, v in CROPS.items()}


def km_local_js() -> str:
    """frontend/km-local.js with the crop table and IMD classes injected."""
    js = (FRONTEND / "km-local.js").read_text(encoding="utf-8")
    for marker, value in (("/*__CROPS__*/ null", crops_payload()), ("/*__RAIN_CLASSES__*/ null", RAIN_CLASSES)):
        assert marker in js, marker
        js = js.replace(marker, json.dumps(value, ensure_ascii=False))
    assert "</script" not in js
    return js


def _mod_var(path: Path) -> str:
    rel = path.relative_to(SRC_DIR).as_posix()
    return "__kmMod_" + re.sub(r"[^A-Za-z0-9_]", "_", rel.removesuffix(".js"))


def _collect_modules(entry: Path) -> list[Path]:
    ordered: list[Path] = []
    seen: set[Path] = set()

    def visit(p: Path) -> None:
        p = p.resolve()
        if p in seen:
            return
        seen.add(p)
        text = p.read_text(encoding="utf-8")
        for _, rel in IMPORT_RE.findall(text):
            visit((p.parent / rel).resolve())
        ordered.append(p)

    visit(entry)
    return ordered


def bundle_app_js() -> str:
    modules = _collect_modules(SRC_DIR / "app.js")
    chunks = ["(function () {", '"use strict";']
    for mod in modules:
        raw = mod.read_text(encoding="utf-8")
        exports = EXPORT_NAME_RE.findall(raw)

        def _repl_import(m: re.Match) -> str:
            names = " ".join(m.group(1).split())
            target = (mod.parent / m.group(2)).resolve()
            return f"const {{{names}}} = {_mod_var(target)};"

        body = IMPORT_RE.sub(_repl_import, raw)
        body = EXPORT_DECL_RE.sub("", body)
        var_name = _mod_var(mod)
        if mod.name == "app.js":
            chunks.append(f"(() => {{\n{body}\n}})();")
        else:
            chunks.append(f"const {var_name} = (() => {{\n{body}\nreturn {{{', '.join(exports)}}};\n}})();")
    chunks.append("})();")
    bundled = "\n".join(chunks)
    assert "</script" not in bundled
    return bundled


def build() -> Path:
    js_local = km_local_js()
    js_app = bundle_app_js()
    html = (FRONTEND / "index.html").read_text(encoding="utf-8")

    # Inline CSS stylesheets
    for css_name in ("tokens.css", "farmer.css", "admin.css"):
        link_tag = f'<link rel="stylesheet" href="/static/src/styles/{css_name}">'
        assert link_tag in html, link_tag
        css_text = (SRC_DIR / "styles" / css_name).read_text(encoding="utf-8")
        html = html.replace(link_tag, f"<style>\n{css_text}\n</style>", 1)

    # First <script> tag MUST remain km-local.js for tools/parity_test.mjs
    mod_tag = '<script type="module" src="/static/src/app.js"></script>'
    assert mod_tag in html, mod_tag
    html = html.replace(
        mod_tag,
        f"<script>\n{js_local}\n</script>\n<script>\n{js_app}\n</script>",
        1,
    )

    out = ROOT / "dist" / "kisan-mitra-console.html"
    out.write_text(html, encoding="utf-8")
    return out


if __name__ == "__main__":
    p = build()
    print(f"wrote {p} ({p.stat().st_size / 1024:.0f} KB)")
