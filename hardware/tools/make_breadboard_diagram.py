"""Generates hardware/breadboard_wiring.svg: a picture-style hookup of the LoRaWAN node, with coloured jumper wires.
Pins follow firmware_lora/include/config_lora.h and the physical layout of the common 30-pin ESP32 DevKit V1
(left pins: sensors, switches and RS485; right pins: the LoRa radio). Run:  python hardware/tools/make_breadboard_diagram.py
"""
from __future__ import annotations

import html
from pathlib import Path

W, H = 1760, 1560
BX0, BX1, BY0, BY1 = 620, 940, 170, 1230
LXP, RXP = 660, 900
Y0, STEP = 380, 56
out: list[str] = []
F = "Helvetica, Arial, sans-serif"


def add(s):
    out.append(s)


def text(x, y, s, size=14, weight="400", fill="#222", anchor="start"):
    add(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" font-family="{F}">{html.escape(s)}</text>')


def ry(i):
    return Y0 + STEP * i


def pcb(x0, y0, x1, y1, title, color="#1b5e20", sub=None):
    add(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="8" fill="{color}" stroke="#0b2a0e" stroke-width="2.5"/>')
    text(x0 + 12, y0 + 22, title, 15, "700", "#ffffff")
    if sub:
        text(x0 + 12, y0 + 40, sub, 11, "400", "#d8ead9")


def header(x, y, label, side):
    """a gold header pin with its silkscreen label; side 'R' = label to the left of the pin, 'L' = label to the right."""
    add(f'<circle cx="{x}" cy="{y}" r="7" fill="#d4af37" stroke="#7a6310" stroke-width="2"/>')
    if side == "R":
        text(x - 14, y + 5, label, 13, "700", "#ffffff", "end")
    else:
        text(x + 14, y + 5, label, 13, "700", "#ffffff")


def tag(x, y, label, color, direction="L"):
    """a power flag: short stub in the net colour and the net name."""
    x2 = x - 22 if direction == "L" else x + 22
    add(f'<path d="M{x} {y}H{x2}" stroke="{color}" stroke-width="4"/><circle cx="{x2}" cy="{y}" r="4" fill="{color}"/>')
    if direction == "L":
        text(x2 - 8, y + 5, label, 12, "700", color, "end")
    else:
        text(x2 + 8, y + 5, label, 12, "700", color)


wires: list[tuple[str, str, str, str]] = []     # colour, name, from, to


def jumper(x1, y1, x2, y2, color, name, a, b):
    if y1 == y2:
        add(f'<path d="M{x1} {y1}H{x2}" stroke="#00000033" stroke-width="8" fill="none" stroke-linecap="round"/>')
        add(f'<path d="M{x1} {y1}H{x2}" stroke="{color}" stroke-width="5" fill="none" stroke-linecap="round"/>')
    else:
        d = f"M{x1} {y1}C{(x1+x2)//2 + 60} {y1},{(x1+x2)//2 - 60} {y2},{x2} {y2}"
        add(f'<path d="{d}" stroke="#00000033" stroke-width="8" fill="none" stroke-linecap="round"/>')
        add(f'<path d="{d}" stroke="{color}" stroke-width="5" fill="none" stroke-linecap="round"/>')
    wires.append((color, name, a, b))


add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
add(f'<rect width="{W}" height="{H}" fill="#f4f1ea"/>')
text(30, 44, "Kisan Mitra node KM-01: picture-style hookup with coloured jumper wires", 28, "700")
text(30, 72, "Left side of the ESP32: soil sensors, battery check, power switches and the NPK (RS485) sensor. Right side: the LoRa radio. Power connections are shown as colour flags.", 15, "400", "#555")
text(30, 94, "Module pin order differs between makers: follow the pin NAMES, not the positions. Picture only, not a PCB layout.", 15, "400", "#555")
# power flag legend
lx = 30
for c, n in [("#c62828", "3V3 (3.3 V rail)"), ("#6a1b9a", "SW3V3 (switched 3.3 V)"), ("#111111", "GND (ground)"), ("#e65100", "BAT (battery rail)")]:
    add(f'<path d="M{lx} 124H{lx+40}" stroke="{c}" stroke-width="5"/><circle cx="{lx+40}" cy="124" r="5" fill="{c}"/>')
    text(lx + 54, 129, n, 14, "700", c)
    lx += 54 + len(n) * 8 + 40

# ---------------------------------------------------------------- ESP32
add(f'<rect x="{BX0}" y="{BY0}" width="{BX1-BX0}" height="{BY1-BY0}" rx="16" fill="#14343f" stroke="#0a1e25" stroke-width="4"/>')
add(f'<rect x="{BX0+50}" y="{BY0+16}" width="{BX1-BX0-100}" height="150" rx="6" fill="#d9dde0" stroke="#8a9096" stroke-width="2"/>')
add(f'<rect x="{BX0+66}" y="{BY0+86}" width="{BX1-BX0-132}" height="62" rx="4" fill="#2b2f33"/>')
text((BX0 + BX1) // 2, BY0 + 124, "ESP32-WROOM", 16, "700", "#e8e8e8", "middle")
pts = " ".join(f"{BX0 + 66 + i*13},{BY0 + 28 + (16 if i % 2 else 0)}" for i in range(15))
add(f'<polyline points="{pts}" fill="none" stroke="#b08d2e" stroke-width="4"/>')
text((BX0 + BX1) // 2, BY0 + 74, "antenna: keep clear of metal", 11, "400", "#555", "middle")
left = ["EN", "VP  36", "VN  39", "D34", "D35", "D32", "D33", "D25", "D26", "D27", "D14", "D12", "D13", "GND", "VIN"]
right = ["D23", "D22", "TX0", "RX0", "D21", "D19", "D18", "D5", "TX2  17", "RX2  16", "D4", "D2", "D15", "GND", "3V3"]
for i, l in enumerate(left):
    header(LXP, ry(i), l, "L")
for i, l in enumerate(right):
    header(RXP, ry(i), l, "R")
text((BX0 + BX1) // 2, BY1 - 20, "ESP32 DevKit V1 (30-pin)    USB at the bottom", 13, "700", "#cfe3ea", "middle")

# ---------------------------------------------------------------- left modules
MX0, MX1 = 330, 530
# battery divider
pcb(MX0, ry(1) - 36, MX1, ry(1) + 36, "Battery divider", "#37474f", "BAT 100k o 100k GND")
header(MX1, ry(1), "mid", "R")
tag(MX0, ry(1) - 14, "BAT", "#e65100")
tag(MX0, ry(1) + 14, "GND", "#111111")
jumper(MX1, ry(1), LXP, ry(1), "#8d6e63", "battery", "divider mid point", "GPIO36 (VP)")
# probes
pcb(MX0, ry(3) - 46, MX1, ry(5) + 36, "3 x moisture probe", "#1b5e20", "capacitive, analogue out")
pcols = ["#2e7d32", "#7cb342", "#c0ca33"]
for k in range(3):
    y = ry(3 + k)
    header(MX1, y, f"AOUT {k+1}", "R")
    tag(MX0, y - 9, "SW3V3", "#6a1b9a")
    tag(MX0, y + 9, "GND", "#111111")
    jumper(MX1, y, LXP, y, pcols[k], f"moisture {k+1}", f"probe {k+1} AOUT", f"GPIO{[34,35,32][k]}")
# Q2
pcb(MX0, ry(6) - 24, MX1, ry(6) + 24, "Q2 + boost", "#5d4037", "NPK power, VIN = BAT")
header(MX1, ry(6), "EN", "R")
jumper(MX1, ry(6), LXP, ry(6), "#ab47bc", "NPK power", "Q2 EN", "GPIO33 (D33)")
# RS485 transceiver
pcb(MX0, ry(7) - 28, MX1, ry(9) + 32, "3.3 V RS485 module", "#00695c")
for k, (lab, g, nm, col) in enumerate([("RO", "GPIO25 (D25)", "RS485 RX", "#00acc1"), ("DI", "GPIO26 (D26)", "RS485 TX", "#039be5"), ("DE+RE", "GPIO27 (D27)", "RS485 direction", "#6d4c41")]):
    y = ry(7 + k)
    header(MX1, y, lab, "R")
    jumper(MX1, y, LXP, y, col, nm, f"RS485 {lab}", g)
tag(MX0, ry(9) - 14, "3V3", "#c62828")
tag(MX0, ry(9) + 10, "GND", "#111111")
# Q1
pcb(MX0, ry(10) - 22, MX1, ry(10) + 24, "Q1: sensor power", "#5d4037")
header(MX1, ry(10), "EN", "R")
jumper(MX1, ry(10), LXP, ry(10), "#e91e63", "sensor power", "Q1 EN", "GPIO14 (D14)")
# DHT22
pcb(MX0, ry(12) - 44, MX1, ry(12) + 40, "DHT22 air sensor", "#455a64", "10k: DATA to VCC")
header(MX1, ry(12), "DATA", "R")
tag(MX0, ry(12) - 14, "SW3V3", "#6a1b9a")
tag(MX0, ry(12) + 14, "GND", "#111111")
jumper(MX1, ry(12), LXP, ry(12), "#fb8c00", "DHT22", "DHT22 DATA", "GPIO13 (D13)")
# board power flags (left)
tag(LXP - 14, ry(13), "GND", "#111111", "L")
text(LXP - 52, ry(14) + 5, "VIN: not used", 12, "400", "#777", "end")

# NPK sensor (far left, beside the RS485 module)
nx0, nx1, ny0, ny1 = 60, 250, ry(7) - 30, ry(9) + 20
add(f'<rect x="{nx0}" y="{ny0}" width="{nx1-nx0}" height="{ny1-ny0}" rx="8" fill="#8d6e63" stroke="#4e342e" stroke-width="2.5"/>')
text(nx0 + 12, ny0 + 52 + 40, "NPK soil", 15, "700", "#fff")
text(nx0 + 12, ny0 + 52 + 60, "sensor", 15, "700", "#fff")
text(nx0 + 12, ny0 + 52 + 82, "RS485 / Modbus", 11, "400", "#f3e5e0")
add(f'<path d="M{nx0+70} {ny1}v34" stroke="#bbb" stroke-width="10" stroke-linecap="round"/>')
text(nx0 + 12, ny1 + 60, "probe goes in the soil", 11, "400", "#555")
header(nx1, ry(7), "A+", "R")
header(nx1, ry(8), "B-", "R")
add(f'<path d="M{MX0} {ry(7)}H{nx1}" stroke="#00000033" stroke-width="8"/><path d="M{MX0} {ry(7)}H{nx1}" stroke="#7b1fa2" stroke-width="5"/>')
add(f'<path d="M{MX0} {ry(8)}H{nx1}" stroke="#00000033" stroke-width="8"/><path d="M{MX0} {ry(8)}H{nx1}" stroke="#ff7043" stroke-width="5"/>')
add(f'<circle cx="{MX0}" cy="{ry(7)}" r="7" fill="#d4af37" stroke="#7a6310" stroke-width="2"/><circle cx="{MX0}" cy="{ry(8)}" r="7" fill="#d4af37" stroke="#7a6310" stroke-width="2"/>')
text(MX0 + 12, ry(7) + 22, "A", 12, "700", "#fff")
text(MX0 + 12, ry(8) + 22, "B", 12, "700", "#fff")
wires.append(("#7b1fa2", "RS485 A", "RS485 module A", "NPK A+"))
wires.append(("#ff7043", "RS485 B", "RS485 module B", "NPK B-"))
# Q2 output to the NPK sensor
add(f'<path d="M{MX0} {ry(6)-8}H110V{ny0}" stroke="#00000033" stroke-width="8" fill="none"/><path d="M{MX0} {ry(6)-8}H110V{ny0}" stroke="#c62828" stroke-width="5" fill="none"/>')
add(f'<path d="M{MX0} {ry(6)+10}H150V{ny0}" stroke="#00000033" stroke-width="8" fill="none"/><path d="M{MX0} {ry(6)+10}H150V{ny0}" stroke="#111111" stroke-width="5" fill="none"/>')
text(104, ny0 - 6, "V+", 12, "700", "#c62828", "end")
text(176, ny0 - 6, "GND", 12, "700", "#111")
wires.append(("#c62828", "NPK V+", "Q2 boost output (5-12 V, set per sensor)", "NPK V+"))
wires.append(("#111111", "NPK GND", "Q2 ground", "NPK GND"))

# ---------------------------------------------------------------- right: LoRa module
LX0, LX1 = 1180, 1440
Ly = [494, 530, 566, 602, 638, 674, 710]
pcb(LX0, 440 - 14, LX1, 820, "LoRa module SX1276 / RFM95", "#1a237e", "865-867 MHz band")
rows = [("MOSI", 0, "#1e88e5", "SPI MOSI", "GPIO23 (D23)"), ("MISO", 5, "#43a047", "SPI MISO", "GPIO19 (D19)"),
        ("SCK", 6, "#fdd835", "SPI SCK", "GPIO18 (D18)"), ("NSS", 7, "#fb8c00", "SPI chip select", "GPIO5 (D5)"),
        ("RESET", 8, "#ec407a", "radio reset", "GPIO17 (TX2)"), ("DIO1", 9, "#9e9e9e", "radio DIO1", "GPIO16 (RX2)"),
        ("DIO0", 10, "#8e24aa", "radio DIO0", "GPIO4 (D4)")]
for (lab, ri, col, nm, g), y2 in zip(rows, Ly):
    header(LX0, y2, lab, "L")
    jumper(RXP, ry(ri), LX0, y2, col, nm, f"LoRa {lab}", g)
add(f'<path d="M{LX1-70} 426v-34a20 20 0 0 1 40 0v34" stroke="#333" stroke-width="5" fill="none"/>')
text(LX1 - 28, 396, "865 MHz antenna: fit it first", 12, "700", "#333")
header(LX1, 760, "3V3", "R")
header(LX1, 788, "GND", "R")
tag(LX1, 760, "3V3", "#c62828", "R")
tag(LX1, 788, "GND", "#111111", "R")
text(LX0 + 12, 808, "100 uF capacitor across 3V3 and GND", 11, "400", "#d0d6ff")
# ESP32 right-hand power pins
tag(RXP + 14, ry(13), "GND", "#111111", "R")
tag(RXP + 14, ry(14), "3V3 in (from the regulator)", "#c62828", "R")
text(RXP + 50, ry(0) - 36, "right side: radio only", 12, "700", "#777")

# ---------------------------------------------------------------- wire table
ty = 1300
text(30, ty, "Wire list (colour = jumper wire colour in the picture)", 18, "700")
cols = [30, 600, 1180]
for i, (c, nm, a, b) in enumerate(wires):
    col = i % 3
    row = i // 3
    x = cols[col]
    y = ty + 30 + row * 30
    add(f'<rect x="{x}" y="{y-14}" width="34" height="14" rx="4" fill="{c}" stroke="#333" stroke-width="1"/>')
    text(x + 44, y - 2, f"{a}  ->  {b}", 13)
text(30, ty + 30 + ((len(wires) + 2) // 3) * 30 + 14, "Not drawn: the battery, panel, charge controller and fuse (see wiring.svg), and the regulator that feeds the 3V3 pin.", 13, "400", "#555")
add("</svg>")
Path(__file__).resolve().parents[1].joinpath("breadboard_wiring.svg").write_text("\n".join(out))
print("wrote hardware/breadboard_wiring.svg", len(wires), "wires")
