"""Generates hardware/board_connections.svg: a pin-by-pin hookup diagram for the LoRaWAN node.
Pins come from firmware_lora/include/config_lora.h. Every wire is straight: a component pin and the ESP32 pin it
connects to are drawn at the same height. Run:  python hardware/tools/make_board_diagram.py
"""
from __future__ import annotations

import html
from pathlib import Path

W, H = 1780, 1360
BX0, BX1 = 640, 1020                      # ESP32 board: left and right edge
LX0, LX1 = 40, 400                        # left component boxes
RX0, RX1 = 1160, 1460                     # right component boxes
NX0, NX1 = 1560, 1760                     # NPK sensor box
SIG, PWR, GND, SW = "#1565c0", "#c62828", "#222222", "#6a1b9a"
out: list[str] = []


def add(s):
    out.append(s)


def text(x, y, s, size=15, weight="400", fill="#222", anchor="start"):
    add(f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}" '
        f'font-family="Helvetica, Arial, sans-serif">{html.escape(s)}</text>')


def dot(x, y, c):
    add(f'<circle cx="{x}" cy="{y}" r="5" fill="{c}"/>')


def wire(x1, x2, y, c, dash=False):
    d = ' stroke-dasharray="8 5"' if dash else ""
    add(f'<path d="M{x1} {y}H{x2}" stroke="{c}" stroke-width="3.5" fill="none"{d}/>')
    dot(x1, y, c)
    dot(x2, y, c)


def box(x0, y0, x1, y1, fill, stroke):
    add(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="2.5"/>')


add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
add(f'<rect width="{W}" height="{H}" fill="#ffffff"/>')
text(30, 42, "Kisan Mitra field node KM-01 (LoRaWAN): board connections", 28, "700")
text(30, 70, "Each line is one wire, drawn straight from the ESP32 pin to the module pin. Pin numbers are ESP32 GPIO numbers from firmware_lora/include/config_lora.h.", 15, "400", "#555")
text(30, 92, "Drawn by function, not by the physical side of the board (see esp32_pinout.png for the side each pin is on). Module pin names vary by maker: match them to your datasheet.", 15, "400", "#555")
lx = 30
for c, d, label in [(SIG, False, "signal wire"), (PWR, False, "3.3 V or battery power"), (SW, True, "switched 3.3 V (sensors only)"), (GND, False, "ground")]:
    wire_d = ' stroke-dasharray="8 5"' if d else ""
    add(f'<path d="M{lx} 122H{lx+50}" stroke="{c}" stroke-width="4"{wire_d}/>')
    text(lx + 60, 127, label, 15)
    lx += 60 + len(label) * 8 + 50

# ---------------------------------------------------------------- left groups: (y of each pin)
Y_PROBE = [200, 240, 280]
Y_DHT, Y_DIV, Y_Q1 = 370, 460, 550
Y_3V3L, Y_GNDL = 650, 700
# ---------------------------------------------------------------- right groups
Y_LORA = [200 + 40 * i for i in range(7)]            # SCK MISO MOSI NSS DIO0 DIO1 RESET: 200..440
Y_RS = [620, 660, 700]                               # DI, RO, DE/RE (A and B leave on the right at 620 and 660)
Y_Q2 = 860                                           # EN; boost output on the right at 860, ground at 900
Y_3V3R, Y_GNDR = 980, 1020
BY0, BY1 = 150, 1070
add(f'<rect x="{BX0}" y="{BY0}" width="{BX1-BX0}" height="{BY1-BY0}" rx="16" fill="#ede7f6" stroke="#5e35b1" stroke-width="4"/>')
text((BX0 + BX1) // 2, BY0 + 34, "ESP32 DevKit", 24, "700", "#2a1a5e", "middle")
text((BX0 + BX1) // 2, BY1 - 18, "3.3 V logic only: no 5 V on any pin", 14, "400", "#555", "middle")

left_pins = list(zip(Y_PROBE, [("GPIO34", "moisture 1"), ("GPIO35", "moisture 2"), ("GPIO32", "moisture 3")])) + [
    (Y_DHT, ("GPIO13", "DHT22 data")), (Y_DIV, ("GPIO36", "battery divider")), (Y_Q1, ("GPIO14", "sensor power switch")),
    (Y_3V3L, ("3V3", "3.3 V rail")), (Y_GNDL, ("GND", "ground"))]
right_pins = list(zip(Y_LORA, [("GPIO18", "SPI clock"), ("GPIO19", "SPI MISO"), ("GPIO23", "SPI MOSI"), ("GPIO5", "SPI chip select"),
                                ("GPIO4", "radio DIO0"), ("GPIO16", "radio DIO1"), ("GPIO17", "radio reset")])) + [
    (Y_RS[0], ("GPIO26", "RS485 TX")), (Y_RS[1], ("GPIO25", "RS485 RX")), (Y_RS[2], ("GPIO27", "RS485 direction")),
    (Y_Q2, ("GPIO33", "NPK power enable")), (Y_3V3R, ("3V3", "3.3 V rail")), (Y_GNDR, ("GND", "ground"))]
for y, (pin, role) in left_pins:
    text(BX0 + 16, y + 5, pin, 17, "700", "#2a1a5e")
    text(BX0 + 100, y + 5, role, 13, "400", "#555")
for y, (pin, role) in right_pins:
    text(BX1 - 16, y + 5, pin, 17, "700", "#2a1a5e", "end")
    text(BX1 - 100, y + 5, role, 13, "400", "#555", "end")


def left_box(y_top, y_bot, fill, stroke, title, lines):
    box(LX0, y_top, LX1, y_bot, fill, stroke)
    text(LX0 + 14, y_top + 26, title, 17, "700")
    for i, l in enumerate(lines):
        text(LX0 + 14, y_top + 48 + i * 19, l, 13, "400", "#555")


# ---- left side
left_box(Y_PROBE[0] - 40, Y_PROBE[2] + 40, "#e8f5e9", "#2e7d32", "3 x capacitive moisture probe",
         ["each probe: VCC to switched 3.3 V,", "GND to ground"])
for i, y in enumerate(Y_PROBE):
    text(LX1 - 14, y + 5, f"probe {i+1} AOUT", 14, "400", "#222", "end")
    wire(LX1, BX0, y, SIG)
left_box(Y_DHT - 40, Y_DHT + 40, "#e8f5e9", "#2e7d32", "DHT22 air sensor", ["VCC: switched 3.3 V, GND: ground", "10k between DATA and VCC"])
text(LX1 - 14, Y_DHT + 5, "DATA", 14, "400", "#222", "end")
wire(LX1, BX0, Y_DHT, SIG)
left_box(Y_DIV - 40, Y_DIV + 40, "#eef3ff", "#3a4ab8", "Battery voltage divider", ["battery + --100k--o--100k-- GND"])
text(LX1 - 14, Y_DIV + 5, "middle point (o)", 14, "400", "#222", "end")
wire(LX1, BX0, Y_DIV, SIG)
left_box(Y_Q1 - 40, Y_Q1 + 50, "#fff4d6", "#b07a00", "Load switch Q1: sensor power", ["IN = 3V3, OUT = switched 3.3 V", "(to probes and DHT22), GND"])
text(LX1 - 14, Y_Q1 + 5, "EN (enable)", 14, "400", "#222", "end")
wire(LX1, BX0, Y_Q1, SIG)
text(LX1 - 14, Y_3V3L + 5, "3.3 V rail (Q1 IN, radio, RS485)", 14, "400", "#222", "end")
wire(LX1 + 20, BX0, Y_3V3L, PWR)
text(LX1 - 14, Y_GNDL + 5, "ground rail", 14, "400", "#222", "end")
wire(LX1 + 20, BX0, Y_GNDL, GND)

# ---- right side: LoRa module
box(RX0, Y_LORA[0] - 50, RX1, Y_LORA[-1] + 112, "#eef3ff", "#3a4ab8")
text(RX0 + 14, Y_LORA[0] - 26, "LoRa module SX1276 / RFM95", 17, "700")
for p, y in zip(["SCK", "MISO", "MOSI", "NSS (CS)", "DIO0", "DIO1", "RESET"], Y_LORA):
    text(RX0 + 20, y + 5, p, 14)
    wire(BX1, RX0, y, SIG)
for i, l in enumerate(["3V3: 3.3 V rail    GND: ground rail", "ANT: 865 MHz antenna, fitted FIRST", "100 uF capacitor across 3V3 and GND"]):
    text(RX0 + 14, Y_LORA[-1] + 38 + i * 24, l, 13, "400", "#555")

# ---- RS485 transceiver
box(RX0, Y_RS[0] - 50, RX1, Y_RS[2] + 90, "#e8f5e9", "#2e7d32")
text(RX0 + 14, Y_RS[0] - 26, "3.3 V RS485 transceiver", 17, "700")
for lab, y in zip(["DI  (from GPIO26 TX)", "RO  (to GPIO25 RX)", "DE and RE joined (GPIO27)"], Y_RS):
    text(RX0 + 20, y + 5, lab, 14)
    wire(BX1, RX0, y, SIG)
text(RX0 + 14, Y_RS[2] + 40, "VCC: 3.3 V rail    GND: ground rail", 13, "400", "#555")
text(RX0 + 14, Y_RS[2] + 62, "A and B leave on the right to the sensor", 13, "400", "#555")
text(RX1 - 14, Y_RS[0] + 5, "A", 15, "700", "#222", "end")
text(RX1 - 14, Y_RS[1] + 5, "B", 15, "700", "#222", "end")

# ---- Q2 + boost
box(RX0, Y_Q2 - 50, RX1, Y_Q2 + 90, "#fff4d6", "#b07a00")
text(RX0 + 14, Y_Q2 - 26, "Load switch Q2 + boost converter", 17, "700")
text(RX0 + 20, Y_Q2 + 5, "EN (from GPIO33)", 14)
wire(BX1, RX0, Y_Q2, SIG)
text(RX0 + 14, Y_Q2 + 34, "VIN: battery rail   GND: ground", 13, "400", "#555")
text(RX0 + 14, Y_Q2 + 56, "OUT: 5-12 V, set per sensor", 13, "400", "#555")
text(RX1 - 14, Y_Q2 + 5, "OUT", 15, "700", "#222", "end")
text(RX1 - 14, Y_Q2 + 45, "GND", 15, "700", "#222", "end")

# ---- NPK sensor
box(NX0, Y_RS[0] - 80, NX1, Y_Q2 + 90, "#e8f5e9", "#2e7d32")
text(NX0 + 14, Y_RS[0] - 52, "NPK soil sensor", 17, "700")
text(NX0 + 14, Y_RS[0] - 32, "RS485 / Modbus", 13, "400", "#555")
for lab, y, c in [("A+", Y_RS[0], SIG), ("B-", Y_RS[1], SIG), ("V+", Y_Q2, PWR), ("GND", Y_Q2 + 40, GND)]:
    text(NX0 + 20, y + 5, lab, 15, "700")
    wire(RX1, NX0, y, c)
text(NX0 + 14, Y_Q2 + 72, "check its datasheet for voltage", 12, "400", "#555")

# ---- notes
ny0 = 1120
text(30, ny0, "Check before you power it", 20, "700")
notes = [
    "1. Fit the LoRa antenna before power. Transmitting without an antenna can damage the radio.",
    "2. Battery wiring: panel -> charge controller -> battery -> 2 A fuse -> battery rail. Check polarity twice; a battery connected backwards can destroy the board.",
    "3. ESP32 pins are 3.3 V only. Never connect a 5 V signal to a GPIO. The RS485 transceiver must be a 3.3 V part.",
    "4. The NPK sensor may need 5 V to 12 V and draws more than a probe: power it from Q2 and the boost converter, not from the ESP32 3V3 pin.",
    "5. Q1 and Q2 are generic: use logic-level MOSFETs or load-switch ICs and follow their datasheets for pin names and high-side or low-side wiring.",
    "6. Power the 3V3 pin from a low-dropout 3.3 V regulator that runs from the battery. Do not put a 3.7 V lithium cell on VIN: the board regulator needs about 1 V of headroom.",
    "7. Cheap modules label pins differently (NSS may be CS, DO may be MISO). Match each wire to your module's datasheet and test one module at a time.",
]
for i, n in enumerate(notes):
    text(30, ny0 + 32 + i * 28, n, 15)
add("</svg>")
Path(__file__).resolve().parents[1].joinpath("board_connections.svg").write_text("\n".join(out))
print("wrote hardware/board_connections.svg")
