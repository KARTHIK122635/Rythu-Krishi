"""Draws the node as four picture-style wiring diagrams (board pictures, coloured wires), one per sub-circuit.

    python hardware/tools/make_fritzing_style.py

Writes hardware/diagrams/1_lora.svg, 2_soil_sensors.svg, 3_npk_rs485.svg and 4_power.svg. The ESP32 is the common 30-pin
DevKit V1, USB at the left, pins along the top and bottom edges. Pins follow firmware_lora/include/config_lora.h.
These are my own drawings in a Fritzing-like style, not exported from Fritzing.
"""
from __future__ import annotations

import html
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "diagrams"
F = "Helvetica, Arial, sans-serif"
TOP = ["VIN", "GND", "D13", "D12", "D14", "D27", "D26", "D25", "D33", "D32", "D35", "D34", "VN", "VP", "EN"]
BOT = ["3V3", "GND", "D15", "D2", "D4", "RX2", "TX2", "D5", "D18", "D19", "D21", "RX0", "TX0", "D22", "D23"]
BW, BH, PITCH = 560, 176, 35

# wire colours
RED, BLACK, BLUE, GREEN, YELLOW, ORANGE = "#d32f2f", "#1a1a1a", "#1e66d0", "#2e9e44", "#f2c200", "#f57c00"
PINK, PURPLE, CYAN, BROWN, GREY, LIME, TEAL = "#e91e8c", "#7b1fa2", "#00acc1", "#795548", "#9e9e9e", "#8bc34a", "#00897b"


class Scene:
    def __init__(self, w: int, h: int, title: str, footer: str):
        self.w, self.h = w, h
        self.o: list[str] = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">',
                             f'<rect width="{w}" height="{h}" fill="#ffffff"/>']
        self.text(w // 2, 44, title, 30, "700", "#d0021b", "middle")
        self.text(w // 2, h - 16, footer, 13, "400", "#777", "middle")

    # ---- primitives
    def add(self, s):
        self.o.append(s)

    def text(self, x, y, s, size=13, weight="400", fill="#222", anchor="start", rot=None):
        tr = f' transform="rotate({rot} {x} {y})"' if rot is not None else ""
        self.add(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" font-family="{F}"{tr}>{html.escape(s)}</text>')

    def rect(self, x, y, w, h, fill, stroke="#222", sw=2, rx=6):
        self.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"/>')

    def pin(self, x, y, r=6):
        self.add(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#d9b13b" stroke="#6d5410" stroke-width="2"/><circle cx="{x}" cy="{y}" r="{r-3.5}" fill="#3a2f0b"/>')

    def wire(self, pts, color, name=None):
        d = "M" + " L".join(f"{x} {y}" for x, y in pts)
        self.add(f'<path d="{d}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/>')
        self.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"/>')
        for x, y in (pts[0], pts[-1]):
            self.add(f'<circle cx="{x}" cy="{y}" r="5" fill="{color}" stroke="#000" stroke-opacity=".35" stroke-width="1.5"/>')

    def flag(self, x, y, label, color, direction="down"):
        """short stub for a power rail connection (3V3, SW3V3, GND, BAT)"""
        dx, dy = {"down": (0, 22), "up": (0, -22), "left": (-26, 0), "right": (26, 0)}[direction]
        self.add(f'<path d="M{x} {y}L{x+dx} {y+dy}" stroke="{color}" stroke-width="6" stroke-linecap="round"/><circle cx="{x+dx}" cy="{y+dy}" r="5" fill="{color}"/>')
        ax = {"down": 0, "up": 0, "left": -10, "right": 10}[direction]
        ay = {"down": 20, "up": -12, "left": 5, "right": 5}[direction]
        anchor = {"down": "middle", "up": "middle", "left": "end", "right": "start"}[direction]
        self.text(x + dx + ax, y + dy + ay, label, 12, "700", color if color != BLACK else "#111", anchor)

    def save(self, name):
        self.add("</svg>")
        OUT.mkdir(exist_ok=True)
        (OUT / name).write_text("\n".join(self.o))

    # ---- the ESP32 DevKit (USB left), returns pin coordinates
    def esp32(self, bx, by):
        s = self
        s.rect(bx, by, BW, BH, "#16181b", "#000", 3, 10)
        s.rect(bx - 16, by + BH // 2 - 24, 30, 48, "#b9bec3", "#6b7075", 2, 4)                  # micro-USB
        s.rect(bx + 104, by + 70, 38, 36, "#2a2d31", "#000", 1.5, 3)                              # USB chip
        for yy, lab in [(by + 64, "EN"), (by + 96, "BOOT")]:
            s.rect(bx + 160, yy, 34, 24, "#d0d3d6", "#555", 1.5, 4)
            s.text(bx + 177, yy + 16, lab, 9, "700", "#222", "middle")
        s.rect(bx + 232, by + 62, 232, 52, "#cfd3d6", "#8a9096", 2, 3)                            # module
        s.rect(bx + 262, by + 74, 150, 28, "#2b2f33", "#000", 1.5, 3)
        s.text(bx + 337, by + 93, "ESP-WROOM-32", 12, "700", "#ddd", "middle")
        pts = " ".join(f"{bx + 478 + i * 8},{by + 66 + (26 if i % 2 else 0)}" for i in range(6))
        s.add(f'<polyline points="{pts}" fill="none" stroke="#c9a227" stroke-width="3"/>')
        top, bot = {}, {}
        for i, lab in enumerate(TOP):
            x = bx + 36 + PITCH * i
            s.pin(x, by + 14, 7)
            s.text(x + 4, by + 30, lab, 11, "700", "#f0f0f0", "start", rot=90)
            top[i] = (x, by + 14)
        for i, lab in enumerate(BOT):
            x = bx + 36 + PITCH * i
            s.pin(x, by + BH - 14, 7)
            s.text(x + 4, by + BH - 30, lab, 11, "700", "#f0f0f0", "start", rot=-90)
            bot[i] = (x, by + BH - 14)
        return top, bot


def pin_x(bx, i):
    return bx + 36 + PITCH * i


def board(s, x, y, w, h, title, fill, sub=None, ty=22):
    s.rect(x, y, w, h, fill, "#10202a", 2.5, 8)
    if title:
        s.text(x + w // 2, y + ty, title, 14, "700", "#fff", "middle")
    if sub:
        s.text(x + w // 2, y + ty + 18, sub, 11, "400", "#e0eef5", "middle")


# ====================================================================== 1. LoRa module
def lora():
    s = Scene(980, 640, "ESP32 LoRaWAN node: LoRa module (SX1276 / RFM95)",
              "Kisan Mitra node KM-01. Module pin order and names differ between makers: follow the pin NAMES. Fit the antenna before power.")
    bx, by = 60, 80
    top, bot = s.esp32(bx, by)
    yb = bot[0][1]
    ym = 400                                                     # module header (top edge) y
    mx0, mx1 = pin_x(bx, 2) - 24, pin_x(bx, 10) + 70
    board(s, mx0, ym - 12, mx1 - mx0, 150, "LoRa module SX1276 / RFM95", "#243b8a", "865-867 MHz band, 3.3 V only", ty=62)
    s.rect(mx0 + 190, ym + 90, 90, 40, "#c9ced2", "#6b7075", 2, 3)
    s.text(mx0 + 235, ym + 115, "SX1276", 12, "700", "#333", "middle")
    # antenna with SMA-style connector
    s.rect(mx1 - 4, ym + 40, 30, 22, "#b9bec3", "#6b7075", 2, 3)
    s.add(f'<line x1="{mx1+26}" y1="{ym+51}" x2="{mx1+120}" y2="{ym+51}" stroke="#333" stroke-width="9" stroke-linecap="round"/>')
    s.text(mx1 + 74, ym + 84, "865 MHz antenna", 12, "700", "#333", "middle")
    s.text(mx1 + 74, ym + 100, "(fit it first)", 12, "400", "#333", "middle")
    # header and wires: ESP index -> module index
    cols = [(0, 2, "3V3", RED, 300), (1, 3, "GND", BLACK, 270), (4, 4, "DIO0", PURPLE, None), (5, 5, "DIO1", GREY, None),
            (6, 6, "RESET", PINK, None), (7, 7, "NSS", ORANGE, None), (8, 8, "SCK", YELLOW, None), (9, 9, "MISO", GREEN, None), (14, 10, "MOSI", BLUE, 330)]
    for ei, mi, lab, col, lvl in cols:
        xe, xm = pin_x(bx, ei), pin_x(bx, mi)
        s.pin(xm, ym, 7)
        s.text(xm, ym + 26, lab, 12, "700", "#fff", "middle")
        pts = [(xe, yb), (xe, lvl), (xm, lvl), (xm, ym)] if lvl else [(xe, yb), (xm, ym)]
        s.wire(pts, col)
    s.save("1_lora.svg")


# ====================================================================== 2. soil sensors
def soil():
    s = Scene(1260, 790, "ESP32 soil sensors: 3 moisture probes, DHT22, battery check and power switch Q1",
              "Power flags join the matching supply: red 3V3, purple SW3V3 (switched by Q1), black GND, orange BAT. DHT22 3-pin board assumed (it has its pull-up).")
    bx, by = 60, 550
    top, bot = s.esp32(bx, by)
    ymod = 360                                                   # y of the module pins (bottom edge of each module)
    s.text(60, 84, "ESP32 GND and 3V3 join the same rails: see 4_power.png.", 13, "400", "#555")
    # DHT22
    xd = pin_x(bx, 2)
    board(s, xd - 62, ymod - 150, 124, 150, "", "#e8eaed")
    s.rect(xd - 48, ymod - 130, 96, 70, "#f5f5f5", "#9aa0a6", 2, 4)
    s.text(xd, ymod - 98, "DHT22", 16, "700", "#333", "middle")
    s.text(xd, ymod - 80, "air sensor", 11, "400", "#555", "middle")
    for dx, lab in [(-35, "VCC"), (0, "DATA"), (35, "GND")]:
        s.pin(xd + dx, ymod, 7)
        s.text(xd + dx, ymod - 12, lab, 10, "700", "#333", "middle")
    s.flag(xd - 35, ymod, "SW3V3", PURPLE)
    s.flag(xd + 35, ymod, "GND", BLACK)
    s.wire([top[2], (xd, ymod)], ORANGE)
    # Q1 load switch (EN from D14)
    q0 = 300
    board(s, q0 - 50, ymod - 130, 210, 130, "Q1 load switch", "#5d4037", "3.3 V in, SW3V3 out")
    for lab, x in [("VIN", q0 - 15), ("OUT", q0 + 20), ("GND", q0 + 55), ("EN", q0 + 90)]:
        s.pin(x, ymod, 7)
        s.text(x, ymod - 12, lab, 10, "700", "#fff", "middle")
    s.flag(q0 - 15, ymod, "3V3", RED)
    s.flag(q0 + 20, ymod, "SW3V3", PURPLE)
    s.flag(q0 + 55, ymod, "GND", BLACK)
    # levels for the right-moving signal wires: the rightmost source gets the lowest level
    lv = {"q1": 490, "p3": 478, "p2": 466, "p1": 454, "div": 442}
    s.wire([top[4], (top[4][0], lv["q1"]), (q0 + 90, lv["q1"]), (q0 + 90, ymod)], PINK)
    for lab, ei, cx, col, key in [("probe 3", 9, 660, LIME, "p3"), ("probe 2", 10, 830, GREEN, "p2"), ("probe 1", 11, 1000, TEAL, "p1")]:
        board(s, cx - 75, ymod - 250, 150, 250, "", "#1b5e20")
        s.text(cx, ymod - 226, lab, 13, "700", "#fff", "middle")
        s.text(cx, ymod - 208, "capacitive", 10, "400", "#cfe8d1", "middle")
        s.rect(cx - 30, ymod - 190, 60, 120, "#2e7d32", "#0b3d0e", 1.5, 3)
        s.text(cx, ymod - 128, "seal the", 10, "400", "#cfe8d1", "middle")
        s.text(cx, ymod - 114, "board edge", 10, "400", "#cfe8d1", "middle")
        for dx, nm in [(-48, "GND"), (0, "VCC"), (48, "AOUT")]:
            s.pin(cx + dx, ymod, 7)
            s.text(cx + dx, ymod - 12, nm, 10, "700", "#fff", "middle")
        s.flag(cx - 48, ymod, "GND", BLACK)
        s.flag(cx, ymod, "SW3V3", PURPLE)
        s.wire([top[ei], (top[ei][0], lv[key]), (cx + 48, lv[key]), (cx + 48, ymod)], col)
    # battery divider
    dm = 1170
    board(s, dm - 60, ymod - 130, 130, 130, "Battery divider", "#37474f")
    for x0 in (dm - 42, dm + 12):
        s.add(f'<rect x="{x0}" y="{ymod-92}" width="34" height="14" rx="3" fill="#c8a165" stroke="#5a431b" stroke-width="2"/>')
        s.text(x0 + 17, ymod - 60, "100k", 10, "700", "#fff", "middle")
    for dx, nm in [(-35, "BAT"), (5, "MID"), (45, "GND")]:
        s.pin(dm + dx, ymod, 7)
        s.text(dm + dx, ymod - 12, nm, 10, "700", "#fff", "middle")
    s.flag(dm - 35, ymod, "BAT", ORANGE)
    s.flag(dm + 45, ymod, "GND", BLACK)
    s.wire([top[13], (top[13][0], lv["div"]), (dm + 5, lv["div"]), (dm + 5, ymod)], BROWN)
    s.save("2_soil_sensors.svg")


# ====================================================================== 3. NPK sensor over RS485
def npk():
    s = Scene(1140, 800, "ESP32 NPK soil sensor: 3.3 V RS485 module + power switch Q2 with boost",
              "Check your NPK sensor's datasheet: supply voltage, A/B polarity and wire colours differ between makers. Use a 3.3 V RS485 module.")
    bx, by = 60, 560
    top, bot = s.esp32(bx, by)
    ymod = 390                                                   # y of the module bottom pins
    mh = 170
    mtop = ymod - mh
    # RS485 module: VCC, GND, DE+RE, DI, RO sit above ESP pins 3..7
    mx0, mx1 = pin_x(bx, 3) - 30, pin_x(bx, 7) + 22
    board(s, mx0, mtop, mx1 - mx0, mh, "3.3 V RS485 module", "#00695c", "TTL to RS485", ty=60)
    s.rect(mx0 + 20, mtop + 98, 80, 40, "#2b2f33", "#000", 1.5, 3)
    s.text(mx0 + 60, mtop + 123, "MAX3485", 11, "700", "#ddd", "middle")
    for i, lab in [(3, "VCC"), (4, "GND"), (5, "DE+RE"), (6, "DI"), (7, "RO")]:
        x = pin_x(bx, i)
        s.pin(x, ymod, 7)
        s.text(x, ymod - 12, lab, 10, "700", "#fff", "middle")
    s.flag(pin_x(bx, 3), ymod, "3V3", RED)
    s.flag(pin_x(bx, 4), ymod, "GND", BLACK)
    s.wire([top[5], (pin_x(bx, 5), ymod)], BROWN)
    s.wire([top[6], (pin_x(bx, 6), ymod)], BLUE)
    s.wire([top[7], (pin_x(bx, 7), ymod)], CYAN)
    ax, bxx = mx0 + 40, mx0 + 90                                # A and B terminals on the top edge
    for x, lab in [(ax, "A"), (bxx, "B")]:
        s.pin(x, mtop, 6)
        s.text(x, mtop + 22, lab, 11, "700", "#fff", "middle")
    # Q2 + boost: EN above D33 (pin 8)
    q0 = pin_x(bx, 8)
    board(s, q0 - 8, mtop, 236, mh, "Q2 + boost converter", "#5d4037", "NPK power: set the output", ty=60)
    for dx, lab in [(0, "EN"), (35, "VIN"), (70, "GND")]:
        s.pin(q0 + dx, ymod, 7)
        s.text(q0 + dx, ymod - 12, lab, 10, "700", "#fff", "middle")
    s.flag(q0 + 35, ymod, "BAT", ORANGE)
    s.flag(q0 + 70, ymod, "GND", BLACK)
    s.wire([top[8], (q0, ymod)], PURPLE)
    ox, og = q0 + 120, q0 + 170
    for x, lab in [(ox, "OUT+"), (og, "OUT-")]:
        s.pin(x, mtop, 6)
        s.text(x, mtop + 22, lab, 11, "700", "#fff", "middle")
    # NPK sensor at the upper right, its pins on the left edge above the module tops
    nx0, ny0 = 760, 70
    s.rect(nx0, ny0, 250, 150, "#8d6e63", "#4e342e", 2.5, 10)
    s.text(nx0 + 130, ny0 + 128, "NPK soil sensor", 17, "700", "#fff", "middle")
    s.add(f'<rect x="{nx0+115}" y="{ny0+150}" width="30" height="70" rx="8" fill="#b9bec3" stroke="#6b7075" stroke-width="2"/>')
    s.text(nx0 + 130, ny0 + 242, "metal probe: goes in the soil", 11, "400", "#555", "middle")
    ys = {"A+": ny0 + 30, "B-": ny0 + 55, "V+": ny0 + 80, "GND": ny0 + 105}
    for lab, y in ys.items():
        s.pin(nx0, y, 6)
        s.text(nx0 + 14, y + 4, lab, 12, "700", "#fff")
    # leftmost source gets the highest level: no crossings
    s.wire([(ax, mtop), (ax, ys["A+"]), (nx0, ys["A+"])], PURPLE)
    s.wire([(bxx, mtop), (bxx, ys["B-"]), (nx0, ys["B-"])], ORANGE)
    s.wire([(ox, mtop), (ox, ys["V+"]), (nx0, ys["V+"])], RED)
    s.wire([(og, mtop), (og, ys["GND"]), (nx0, ys["GND"])], BLACK)
    s.save("3_npk_rs485.svg")


# ====================================================================== 4. power chain
def power():
    s = Scene(1180, 800, "Power chain: solar panel, charger, battery and 3.3 V regulator to the ESP32",
              "Pick a charger that matches your cell (Li-ion or LiFePO4) and an LDO with low quiescent current. Fuse on the battery + wire. Check polarity twice.")
    bx, by = 60, 70
    top, bot = s.esp32(bx, by)
    yb = bot[0][1]
    # LDO regulator under the ESP32: pins on its top edge aligned with 3V3 (0), GND (1), VIN (2)
    ry_ = 360
    rx0, rx1 = pin_x(bx, 0) - 36, pin_x(bx, 2) + 150
    board(s, rx0, ry_ - 12, rx1 - rx0, 120, "3.3 V LDO regulator", "#6a1b9a", "low quiescent current", ty=58)
    for i, lab in [(0, "VOUT"), (1, "GND"), (2, "VIN")]:
        x = pin_x(bx, i)
        s.pin(x, ry_, 7)
        s.text(x, ry_ + 24, lab, 10, "700", "#fff", "middle")
    s.pin(pin_x(bx, 1), ry_ + 108, 6)
    s.text(pin_x(bx, 1) + 10, ry_ + 100, "GND", 10, "700", "#fff")
    s.wire([bot[0], (pin_x(bx, 0), ry_)], RED)
    s.wire([bot[1], (pin_x(bx, 1), ry_)], BLACK)
    s.text(pin_x(bx, 0) - 10, 268, "3V3 pin", 12, "700", RED, "end")
    s.text(pin_x(bx, 1) + 12, 268, "GND pin", 12, "700", "#111")
    # bottom chain: solar -> charger -> fuse -> battery
    sy = 560
    sx = 50
    s.rect(sx, sy, 200, 120, "#1c3f8f", "#0b1e4d", 3, 6)
    for i in range(1, 4):
        s.add(f'<line x1="{sx+i*50}" y1="{sy}" x2="{sx+i*50}" y2="{sy+120}" stroke="#7fa0e8" stroke-width="2"/>')
    for j in range(1, 3):
        s.add(f'<line x1="{sx}" y1="{sy+j*40}" x2="{sx+200}" y2="{sy+j*40}" stroke="#7fa0e8" stroke-width="2"/>')
    s.text(sx + 100, sy + 148, "Solar panel 6 V", 14, "700", "#222", "middle")
    s.pin(sx + 200, sy + 35, 6)
    s.pin(sx + 200, sy + 85, 6)
    s.text(sx + 186, sy + 39, "+", 16, "700", "#fff", "end")
    s.text(sx + 186, sy + 89, "-", 16, "700", "#fff", "end")
    cx, cy = 330, 540
    board(s, cx, cy, 220, 160, "Solar charge controller", "#00796b", "matches the battery type", ty=26)
    s.rect(cx + 75, cy + 80, 70, 44, "#2b2f33", "#000", 1.5, 3)
    for lab, y in [("IN+", cy + 60), ("IN-", cy + 110)]:
        s.pin(cx, y, 6)
        s.text(cx + 12, y + 4, lab, 11, "700", "#fff")
    for lab, y in [("BAT+", cy + 60), ("BAT-", cy + 110)]:
        s.pin(cx + 220, y, 6)
        s.text(cx + 208, y + 4, lab, 11, "700", "#fff", "end")
    s.wire([(sx + 200, sy + 35), (290, sy + 35), (290, cy + 60), (cx, cy + 60)], RED)
    s.wire([(sx + 200, sy + 85), (270, sy + 85), (270, cy + 110), (cx, cy + 110)], BLACK)
    fx = 640
    s.rect(fx, cy + 40, 90, 40, "#e0e0e0", "#777", 2, 8)
    s.text(fx + 45, cy + 66, "Fuse 2 A", 12, "700", "#333", "middle")
    s.pin(fx, cy + 60, 5)
    s.pin(fx + 90, cy + 60, 5)
    bx0, by0 = 810, 530
    s.rect(bx0, by0, 200, 130, "#2e4a8a", "#0b1e4d", 3, 18)
    s.rect(bx0 + 200, by0 + 45, 14, 40, "#9aa0a6", "#555", 2, 3)
    s.text(bx0 + 100, by0 + 54, "Battery cell", 15, "700", "#fff", "middle")
    s.text(bx0 + 100, by0 + 76, "18650 Li-ion or LiFePO4", 11, "400", "#d8e2ff", "middle")
    s.text(bx0 + 100, by0 + 96, "with protection circuit", 11, "400", "#d8e2ff", "middle")
    s.pin(bx0 + 214, by0 + 65, 6)
    s.text(bx0 + 226, by0 + 70, "+", 18, "700", "#c62828")
    s.pin(bx0, by0 + 110, 6)
    s.text(bx0 - 12, by0 + 116, "-", 18, "700", "#222", "end")
    s.wire([(cx + 220, cy + 60), (fx, cy + 60)], ORANGE)
    s.wire([(fx + 90, cy + 60), (fx + 90, 500), (1050, 500), (1050, by0 + 65), (bx0 + 214, by0 + 65)], ORANGE)
    # battery minus: one black bus along the bottom to the charger BAT- and the regulator's second GND pad
    s.wire([(bx0, by0 + 110), (790, by0 + 110), (790, 735), (30, 735), (30, 500), (pin_x(bx, 1), 500), (pin_x(bx, 1), ry_ + 108)], BLACK)
    s.wire([(cx + 220, cy + 110), (560, cy + 110), (560, 735)], BLACK)
    # battery plus after the fuse feeds the regulator VIN from above
    vin = pin_x(bx, 2)
    s.wire([(fx + 90, 500), (fx + 90, 300), (vin, 300), (vin, ry_)], ORANGE)
    s.text(740, 120, "Feed the ESP32 3V3 pin from this regulator.", 14, "700", "#333")
    s.text(740, 144, "Do not put the 3.7 V cell on VIN: the board's", 13, "400", "#333")
    s.text(740, 162, "regulator needs about 1 V of headroom.", 13, "400", "#333")
    s.text(740, 196, "BAT (orange) also goes to the battery divider", 13, "400", "#333")
    s.text(740, 214, "and to the Q2 boost converter input.", 13, "400", "#333")
    s.save("4_power.svg")


if __name__ == "__main__":
    lora()
    soil()
    npk()
    power()
    print("wrote", ", ".join(sorted(p.name for p in OUT.glob("*.svg"))))
