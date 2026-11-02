"""Generates hardware/esp32_pinout.svg: the ESP32 DevKit (common 30-pin layout) with the pins the node uses highlighted.
Pin order follows the widely sold 30-pin "ESP32 DevKit V1" board. Makers differ: match the labels printed on YOUR board.
Run:  python hardware/tools/make_esp32_pinout.py
"""
from __future__ import annotations

import html
from pathlib import Path

W, H = 1560, 1290
BX0, BX1, BY0, BY1 = 580, 980, 130, 1100
LXP, RXP = 620, 940                        # x of the left and right pin holes
Y0, STEP = 300, 46
out: list[str] = []
FONT = "Helvetica, Arial, sans-serif"


def add(s):
    out.append(s)


def text(x, y, s, size=15, weight="400", fill="#222", anchor="start"):
    add(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" font-family="{FONT}">{html.escape(s)}</text>')


# colour groups: (fill, stroke, name)
G = {
    "moist": ("#e8f5e9", "#2e7d32", "soil sensors"),
    "radio": ("#ede7f6", "#5e35b1", "LoRa radio"),
    "rs485": ("#e0f7fa", "#00838f", "NPK sensor (RS485)"),
    "pwrsw": ("#fff4d6", "#b07a00", "power switches"),
    "batt": ("#e3f2fd", "#1565c0", "battery check"),
    "power": ("#fdecea", "#c62828", "3.3 V power"),
    "gnd": ("#eeeeee", "#222222", "ground"),
    "free": ("#f2f2f2", "#9e9e9e", "unused: leave unconnected"),
    "avoid": ("#fbe9e7", "#d84315", "do not use (boot or USB serial)"),
}
# (silkscreen label, gpio text, group, our use, extra note)
LEFT = [
    ("EN", "reset", "avoid", "reset: leave alone", ""),
    ("VP", "GPIO36", "batt", "battery divider", "input only"),
    ("VN", "GPIO39", "free", "free", "input only"),
    ("D34", "GPIO34", "moist", "moisture probe 1", "input only"),
    ("D35", "GPIO35", "moist", "moisture probe 2", "input only"),
    ("D32", "GPIO32", "moist", "moisture probe 3", "ADC1"),
    ("D33", "GPIO33", "pwrsw", "NPK power enable (Q2)", ""),
    ("D25", "GPIO25", "rs485", "RS485 RX (from RO)", ""),
    ("D26", "GPIO26", "rs485", "RS485 TX (to DI)", ""),
    ("D27", "GPIO27", "rs485", "RS485 DE + RE", ""),
    ("D14", "GPIO14", "pwrsw", "sensor power switch (Q1)", "pulses at boot"),
    ("D12", "GPIO12", "avoid", "avoid: boot pin", "low at boot"),
    ("D13", "GPIO13", "moist", "DHT22 data", ""),
    ("GND", "", "gnd", "ground", ""),
    ("VIN", "", "free", "not used (see note)", ""),
]
RIGHT = [
    ("D23", "GPIO23", "radio", "LoRa MOSI", ""),
    ("D22", "GPIO22", "free", "free", ""),
    ("TX0", "GPIO1", "avoid", "USB serial: leave free", ""),
    ("RX0", "GPIO3", "avoid", "USB serial: leave free", ""),
    ("D21", "GPIO21", "free", "free", ""),
    ("D19", "GPIO19", "radio", "LoRa MISO", ""),
    ("D18", "GPIO18", "radio", "LoRa SCK", ""),
    ("D5", "GPIO5", "radio", "LoRa NSS (chip select)", "pulses at boot"),
    ("TX2", "GPIO17", "radio", "LoRa RESET", ""),
    ("RX2", "GPIO16", "radio", "LoRa DIO1", ""),
    ("D4", "GPIO4", "radio", "LoRa DIO0", ""),
    ("D2", "GPIO2", "free", "free (onboard LED, boot pin)", ""),
    ("D15", "GPIO15", "free", "free (boot pin)", ""),
    ("GND", "", "gnd", "ground", ""),
    ("3V3", "", "power", "3.3 V in, from the regulator", ""),
]

add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
add(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')
text(30, 42, "ESP32 DevKit (30-pin): the pins Kisan Mitra node KM-01 uses", 28, "700")
text(30, 70, "Left pins: soil sensors, battery check, RS485 and the two power switches. Right pins: the LoRa radio. USB connector at the bottom. Boards from different makers differ: match each wire to the labels printed on YOUR board.", 15, "400", "#555")
text(30, 92, "Pin numbers are the ESP32 GPIO numbers in firmware_lora/include/config_lora.h.", 15, "400", "#555")

# ---- the board
add(f'<rect x="{BX0}" y="{BY0}" width="{BX1-BX0}" height="{BY1-BY0}" rx="14" fill="#14343f" stroke="#0a1e25" stroke-width="4"/>')
# ESP32 module with antenna
add(f'<rect x="{BX0+60}" y="{BY0+16}" width="{BX1-BX0-120}" height="140" rx="6" fill="#d9dde0" stroke="#8a9096" stroke-width="2"/>')
add(f'<rect x="{BX0+80}" y="{BY0+80}" width="{BX1-BX0-160}" height="62" rx="4" fill="#2b2f33"/>')
text((BX0 + BX1) // 2, BY0 + 118, "ESP32-WROOM", 17, "700", "#e8e8e8", "middle")
ax0 = BX0 + 80
pts = " ".join(f"{ax0 + i*14},{BY0+26 + (18 if (i//1) % 2 else 0)}" for i in range(0, 14))
add(f'<polyline points="{pts}" fill="none" stroke="#b08d2e" stroke-width="4"/>')
text((BX0 + BX1) // 2, BY0 + 66, "antenna: keep clear of metal", 12, "400", "#555", "middle")
# buttons and USB connector, below the pin rows
for bx, lab in [((BX0 + BX1) // 2 - 80, "EN"), ((BX0 + BX1) // 2 + 38, "BOOT")]:
    add(f'<rect x="{bx}" y="{BY1-100}" width="42" height="32" rx="6" fill="#c9c9c9" stroke="#888" stroke-width="2"/>')
    text(bx + 21, BY1 - 80, lab, 12, "700", "#222", "middle")
add(f'<rect x="{(BX0+BX1)//2-45}" y="{BY1-56}" width="90" height="62" rx="4" fill="#a9afb4" stroke="#6c7378" stroke-width="2"/>')
text((BX0 + BX1) // 2, BY1 - 20, "USB", 15, "700", "#222", "middle")

# ---- pins
def pin(side, i, row):
    sil, gpio, grp, use, note = row
    y = Y0 + i * STEP
    fill, stroke, _ = G[grp]
    x = LXP if side == "L" else RXP
    add(f'<circle cx="{x}" cy="{y}" r="10" fill="#c9a227" stroke="#7a6310" stroke-width="2"/><circle cx="{x}" cy="{y}" r="4" fill="#14343f"/>')
    # silkscreen
    if side == "L":
        text(x + 20, y + 5, sil, 15, "700", "#ffffff")
        if gpio:
            text(x + 66, y + 5, gpio, 12, "400", "#9fc5d3")
    else:
        text(x - 20, y + 5, sil, 15, "700", "#ffffff", "end")
        if gpio:
            text(x - 66, y + 5, gpio, 12, "400", "#9fc5d3", "end")
    # callout
    label = use + (f"  ·  {note}" if note else "")
    weight = "700" if grp not in ("free", "avoid") else "400"
    if side == "L":
        x2 = 460
        add(f'<path d="M{x} {y}H{x2}" stroke="{stroke}" stroke-width="3"/>')
        add(f'<rect x="{x2-360}" y="{y-17}" width="360" height="34" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        text(x2 - 14, y + 5, label, 14, weight, "#222", "end")
    else:
        x2 = 1100
        add(f'<path d="M{x} {y}H{x2}" stroke="{stroke}" stroke-width="3"/>')
        add(f'<rect x="{x2}" y="{y-17}" width="360" height="34" rx="8" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
        text(x2 + 14, y + 5, label, 14, weight, "#222")


for i, r in enumerate(LEFT):
    pin("L", i, r)
for i, r in enumerate(RIGHT):
    pin("R", i, r)

# ---- legend
lx, ly = 30, 1140
text(lx, ly, "Colours", 17, "700")
x = lx
for k in ["moist", "radio", "rs485", "pwrsw", "batt", "power", "gnd", "free", "avoid"]:
    fill, stroke, name = G[k]
    add(f'<rect x="{x}" y="{ly+14}" width="22" height="22" rx="5" fill="{fill}" stroke="{stroke}" stroke-width="2"/>')
    text(x + 30, ly + 31, name, 14)
    x += 30 + len(name) * 7 + 26
notes = [
    "Power: feed the 3V3 pin from a low-dropout 3.3 V regulator that runs from the battery. Do not put a 3.7 V lithium cell on VIN: the board's own regulator needs about 1 V of headroom and wastes battery.",
    "Inputs only: GPIO34, 35, 36 and 39 cannot be outputs. They are used here only as analogue inputs (moisture probes and battery), which is correct.",
    "Boot pins (GPIO0, 2, 12, 15) affect start-up: keep them unconnected. GPIO5 and GPIO14 are known to output a short signal at boot: the LoRa chip-select tolerates it, and on GPIO14 it only powers the sensors briefly.",
]
for i, n in enumerate(notes):
    text(30, ly + 70 + i * 24, n, 14)
add("</svg>")
Path(__file__).resolve().parents[1].joinpath("esp32_pinout.svg").write_text("\n".join(out))
print("wrote hardware/esp32_pinout.svg")
