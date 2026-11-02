"""Builds the printable wiring sheets from the four diagrams in hardware/diagrams/.

    python hardware/tools/make_print_sheet.py
    then print them to PDF/PNG with headless Chrome (commands are in hardware/print/README.md)

Writes hardware/print/sheet_A3.html (all four diagrams on one A3 landscape page) and sheet_A4_pages.html (one diagram
per A4 landscape page, larger text).
"""
from __future__ import annotations

from pathlib import Path

HW = Path(__file__).resolve().parents[1]
OUT = HW / "print"
DIAG = [("1_lora", "1. LoRa radio"), ("2_soil_sensors", "2. Soil sensors, DHT22, battery check, switch Q1"),
        ("3_npk_rs485", "3. NPK sensor over RS485, switch Q2 + boost"), ("4_power", "4. Power chain")]
LEFT_PINS = [("GPIO34", "moisture probe 1"), ("GPIO35", "moisture probe 2"), ("GPIO32", "moisture probe 3"), ("GPIO36 (VP)", "battery divider"),
             ("GPIO13", "DHT22 data"), ("GPIO14", "Q1 enable (sensor power)"), ("GPIO33", "Q2 enable (NPK power)"),
             ("GPIO25", "RS485 RO (receive)"), ("GPIO26", "RS485 DI (transmit)"), ("GPIO27", "RS485 DE + RE")]
RIGHT_PINS = [("GPIO23", "LoRa MOSI"), ("GPIO19", "LoRa MISO"), ("GPIO18", "LoRa SCK"), ("GPIO5", "LoRa NSS (chip select)"),
              ("GPIO4", "LoRa DIO0"), ("GPIO16 (RX2)", "LoRa DIO1"), ("GPIO17 (TX2)", "LoRa RESET"), ("3V3 pin", "3.3 V in, from the LDO regulator"),
              ("GND", "ground")]
CHECK = [
    "Fit the LoRa antenna before power.",
    "Battery: fuse on the + wire, check polarity twice, charger must match the cell (Li-ion or LiFePO4).",
    "ESP32 pins are 3.3 V only: no 5 V signal on any GPIO. Use a 3.3 V RS485 module.",
    "Feed the 3V3 pin from a low-dropout regulator. Do not put a 3.7 V cell on VIN.",
    "Module pin order and names differ between makers: follow the pin NAMES. Match the labels on YOUR ESP32 board.",
    "NPK sensor: supply voltage, A/B polarity and wire colours come from its datasheet.",
    "Wire and test one block at a time, in the order 1 to 4. Design only: not yet tested on hardware.",
]

CSS_COMMON = """
*{box-sizing:border-box} body{margin:0;font-family:Helvetica,Arial,sans-serif;color:#222;background:#fff}
img{display:block}
"""


def pin_table(rows):
    return "<table>" + "".join(f"<tr><td class=p>{a}</td><td>{b}</td></tr>" for a, b in rows) + "</table>"


def a3() -> str:
    cells = "".join(f'<div class="cell"><img src="../diagrams/{n}.svg" alt="{t}"></div>' for n, t in DIAG)
    return f"""<!doctype html><html><head><meta charset="utf-8"><title>Kisan Mitra wiring sheet A3</title><style>
@page{{size:420mm 297mm;margin:0}}
{CSS_COMMON}
.sheet{{width:420mm;height:297mm;padding:7mm 9mm;display:flex;flex-direction:column;gap:3mm}}
h1{{margin:0;font-size:9mm;line-height:1;color:#111}} .sub{{font-size:3.6mm;color:#555;margin:0}}
.grid{{display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:3mm;flex:1;min-height:0}}
.cell{{border:.3mm solid #cfcfcf;border-radius:2mm;display:flex;align-items:center;justify-content:center;padding:1mm;min-height:0;min-width:0}}
.cell img{{max-width:100%;max-height:100%;object-fit:contain}}
.foot{{display:grid;grid-template-columns:1.1fr 1fr 1fr;gap:5mm;font-size:3.2mm;line-height:1.35;border-top:.4mm solid #333;padding-top:2mm}}
.foot h2{{margin:0 0 1mm;font-size:3.6mm}} table{{border-collapse:collapse;width:100%}} td{{padding:.2mm 1mm;font-size:3mm}} td.p{{font-weight:700;white-space:nowrap}}
ul{{margin:0;padding-left:4mm}}
</style></head><body><div class="sheet">
<div><h1>Kisan Mitra field node KM-01: wiring sheet</h1><p class="sub">ESP32 DevKit (30-pin) with LoRa radio, soil sensors, NPK sensor and solar power. Pins follow hardware/firmware_lora/include/config_lora.h.</p></div>
<div class="grid">{cells}</div>
<div class="foot"><div><h2>Check before you power it</h2><ul>{''.join(f'<li>{c}</li>' for c in CHECK)}</ul></div>
<div><h2>ESP32 left-hand pins: sensors and switches</h2>{pin_table(LEFT_PINS)}</div>
<div><h2>ESP32 right-hand pins: LoRa radio, and power</h2>{pin_table(RIGHT_PINS)}</div></div>
</div></body></html>"""


def a4() -> str:
    pages = "".join(
        f'<section class="page"><div class="top"><h1>Kisan Mitra node KM-01: wiring, {t}</h1><span>page {i} of {len(DIAG)}</span></div>'
        f'<div class="fig"><img src="../diagrams/{n}.svg" alt="{t}"></div>'
        f'<p class="note">Match pin NAMES on your own modules and the labels on your ESP32 board. 3.3 V logic only. Design only, not yet tested on hardware.</p></section>'
        for i, (n, t) in enumerate(DIAG, 1))
    return f"""<!doctype html><html><head><meta charset="utf-8"><title>Kisan Mitra wiring pages A4</title><style>
@page{{size:297mm 210mm;margin:0}}
{CSS_COMMON}
.page{{width:297mm;height:210mm;padding:8mm 10mm;display:flex;flex-direction:column;gap:3mm;page-break-after:always;break-after:page}}
.top{{display:flex;justify-content:space-between;align-items:baseline}} h1{{margin:0;font-size:5.5mm}} .top span{{font-size:3.5mm;color:#666}}
.fig{{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}} .fig img{{max-width:100%;max-height:100%;object-fit:contain}}
.note{{margin:0;font-size:3.2mm;color:#555}}
</style></head><body>{pages}</body></html>"""


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    (OUT / "sheet_A3.html").write_text(a3())
    (OUT / "sheet_A4_pages.html").write_text(a4())
    print("wrote hardware/print/sheet_A3.html and sheet_A4_pages.html")
