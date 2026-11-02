# Kisan Mitra field node KM-01 (LoRaWAN): hardware build guide

Status: **first design, not yet built or tested on real hardware, and the firmware has not been compiled.** What has been tested: the 21-byte payload format (the C++ encoder and the Python decoder agree on shared test vectors), the server bridge that receives uplinks (`/api/lorawan/uplink`, 79 backend tests pass), and the airtime calculator. Wiring, firmware, power figures and radio range are a starting design to prove on your bench and in the field. Where a number is an assumption, it says so.

What you are building: a solar-powered box that wakes every 30 minutes, reads three soil-moisture probes, an NPK sensor, air temperature and humidity and its own battery, sends one 21-byte LoRaWAN message, and sleeps. A **village gateway** (see `GATEWAY_GUIDE.md`) hears it and forwards it, through a network server, to the Kisan Mitra backend.

```
field node --LoRa 865 MHz--> gateway --4G or wired--> network server --HTTPS--> /api/lorawan/uplink --> data/readings.jsonl
```

Files here: `print/` (the four diagrams on ONE A3 sheet as PDF and PNG, plus a 4-page A4 PDF), `diagrams/` (four picture-style wiring diagrams in the Fritzing look: `1_lora`, `2_soil_sensors`, `3_npk_rs485`, `4_power`; made by `tools/make_fritzing_style.py`), `breadboard_wiring.png` (picture-style hookup with coloured jumper wires and a wire list), `esp32_pinout.png` (the ESP32 board with the pins we use), `board_connections.png` (pin-by-pin hookup picture; `.svg` is the editable version, made by `tools/make_board_diagram.py`), `wiring.svg` (block overview), `bom.csv` (node parts), `gateway_bom.csv`, `GATEWAY_GUIDE.md`, `firmware_lora/` (this node), `firmware_4g/` (an older design with a 4G modem on every node, kept as an alternative), `tools/` (fake node, NPK calibration fit, LoRa airtime calculator).

---

## 1. Why this design

- **LoRaWAN** is a standard: every message is encrypted and signed per device, any compliant gateway can serve any node, and you can add gateways as you grow.
- **One gateway per village** serves many nodes, so each node needs only a cheap radio and no SIM or data plan.
- **The catch:** you must install and power a gateway, someone must maintain the network server, and a lost message is not retried (see section 8). Range depends on terrain and crops: walk-test before you commit.
- The **865-868 MHz** band is licence-exempt in India under the 2021 DoT rules for low-power short-range devices ([rule text](https://www.thc.nic.in/Central%20Governmental%20Rules/use%20of%20low%20power%20Equipment%20in%20the%20frequency%20band%20865%20to%20868%20MHz%20for%20Short%20Range%20Devices%20Exemption%20from%20Licence%20Rules,2021.pdf), not opened by us). Sources disagree on the allowed power, so read the rule, and check whether selling the device needs type approval.

## 2. The message

The node sends 21 bytes on LoRaWAN port 10. The layout is in `firmware_lora/include/km_payload.h` and is decoded by `backend/app/lorawan.py`:

| Bytes | Field | Notes |
|---|---|---|
| 0 | version | 1 |
| 1-2 | sequence number | counts uplinks |
| 3-8 | moisture x3 | percent x 100; 0xFFFF = probe failed |
| 9-14 | N, P, K | raw mg/kg, or calibrated kg/ha when the flag is set; 0xFFFF = not available |
| 15-16 | air temperature | tenths of a degree; 0x7FFF = failed |
| 17 | humidity | percent; 0xFF = failed |
| 18-19 | battery | millivolts |
| 20 | flags | bit 0: NPK values are calibrated kg/ha |

A failed sensor is sent as "failed", never as zero, so the sensor-health checks can catch it. Signal strength is added by the gateway, not the node.

## 3. Parts

See `bom.csv`. Things to know before you buy:

- **The deck's kit price (about ₹9,100) covers only six items.** The list also needs a charge controller, load switches, a 3.3 V RS485 transceiver, a boost converter, a fuse, an enclosure, cable glands, a mounting pole, sealing material and wiring. These have no price in the deck, so the real node cost is higher. The **gateway** (`gateway_bom.csv`) is a further cost shared by all the nodes it serves. Get quotes and update the business case.
- **Radio module:** buy the 865-868 MHz version, with a matching antenna. Never power it without the antenna connected.
- **NPK sensor:** get its datasheet and note supply voltage, current, baud rate and register addresses. Tutorials disagree, so use your own datasheet.
- **Powering the ESP32:** feed the 3V3 pin from a low-dropout 3.3 V regulator with low quiescent current that runs from the battery. Do not put a 3.7 V lithium cell on the dev board's VIN pin: its regulator needs about 1 V of headroom, so it stops working as the cell drains, and it wastes battery. A bare ESP32 module or a low-power board saves more.
- **Voltage levels:** the ESP32 is 3.3 V. Use a 3.3 V RS485 transceiver; never put 5 V on a pin.

## 4. Power budget (assumptions to replace with your measurements)

| Phase | Time | Average current (assumed) | Charge |
|---|---|---|---|
| Read sensors incl. NPK | 15 s | 150 mA | 0.63 mAh |
| Radio start-up and session restore | 2 s | 80 mA | 0.04 mAh |
| Transmit and two receive windows | about 0.3 s at 100 mA, about 2 s at 15 mA | | 0.02 mAh |
| Deep sleep, everything switched off | about 1,780 s | 1 mA | 0.49 mAh |
| **Per 30-minute cycle** | | | **about 1.2 mAh** |

That is about 57 mAh a day, or about 0.21 Wh. A 2,500 mAh cell would last about five weeks with no sun after a 20% reserve. With 4 peak-sun-hours and 60% system efficiency (assumptions), the panel must supply under 0.1 W on average, so a small 1-3 W panel leaves a wide margin. The weak points are the dev-board sleep current (often far above the chip's own; if it is 10 mA instead of 1 the daily draw is about six times higher), dust on the panel and battery ageing in heat. Without the 4G modem the power budget is much easier than in the 4G design.

**Airtime.** Run `python hardware/tools/lora_airtime.py`. For our message at 48 uplinks a day: SF7 about 77 ms (4 s a day), SF9 about 250 ms (12 s), SF10 about 450 ms (22 s), SF12 about 1.8 s (87 s). Public networks such as The Things Network set a fair-use limit on daily airtime per device (it has been about 30 seconds a day; confirm the current policy). A node at the edge of range that falls back to SF11 or SF12 can exceed it, so either self-host the network server, report hourly, or place a gateway closer.

## 5. Build order: prove each stage before adding the next

Breadboard first. Firmware: `pio run` in `firmware_lora/`, `pio run -t upload`, `pio device monitor`.

1. **ESP32 alone.** Copy `include/secrets.example.h` to `include/secrets.h`. Flash with nothing connected: it should print readings (moisture failed), report that the radio is missing, and sleep. Measure the sleep current now; fix it if it is above budget.
2. **Battery divider (GPIO36).** Compare the printed battery voltage with a multimeter. Adjust `DIVIDER_RATIO`.
3. **Moisture probes.** One at a time: record the raw value in dry air and in water into `MOISTURE_RAW_DRY` and `MOISTURE_RAW_WET`. An unplugged probe must report failed.
4. **DHT22.** Check against a thermometer.
5. **Power gating.** Confirm the switched sensor rail draws nothing while asleep.
6. **NPK sensor.** Read its datasheet, set `NPK_BAUD` and the register addresses in `config_lora.h`, then set `NPK_REGISTERS_CONFIRMED` to 1. Test in damp soil.
7. **Radio.** Connect the LoRa module with its **antenna attached**. Confirm the node starts the radio without errors.
8. **Gateway and network server.** Set up the gateway and register the node (see `GATEWAY_GUIDE.md`). Put the node 5-10 m from the gateway, with a wall in between if possible; very close nodes can overload the gateway receiver. Watch for the join and the first uplink in the network server's live view.
9. **Server link.** Point the network server's HTTP integration at `/api/lorawan/uplink` with the `X-KM-Token` header; check `data/readings.jsonl`.
10. **Field range test**, then **enclosure and install** (section 7), then a **two-week soak test** (section 9).

To test the server before any hardware exists: `python hardware/tools/simulate_node.py` (4G-style JSON packets) or post a sample uplink body to `/api/lorawan/uplink`; the tests in `backend/tests/test_lorawan.py` show the formats.

## 6. Calibration (do not skip: raw readings are not the truth)

**Moisture.** The two-point calibration (dry air, water) gives a rough percent. Check it in your soil: take a sample, weigh it, dry it in an oven at 105 degrees C until the weight stops changing, weigh again. Water content by weight times the soil's bulk density gives volume percent. Compare with the probe at several wetness levels and adjust per probe. Cheap probes differ from each other, so calibrate each one.

**NPK.** Be most careful here.
- Cheap sensors report **mg/kg**, but the engine works in **kg/ha**. For a 15 cm layer of typical soil, 1 mg/kg is roughly 2 kg/ha, but it depends on bulk density and depth.
- Take at least 5 soils from low to high, read each with the sensor, send the same soils to a Soil Health Card lab, put the pairs in a CSV (`nutrient,sensor_mgkg,lab_kgha`), and run `python hardware/tools/fit_npk_calibration.py samples.csv`. It prints the `NPK_SCALE` and `NPK_OFFSET` lines and warns if the fit is poor.
- If the correlation is weak, **do not use the sensor for that nutrient.** Keep `NPK_CALIBRATED 0`; the node then sends raw numbers (flag clear) and the server stores them but keeps them out of the advice.
- Re-check at the start of each season; cheap probes drift.

## 7. Installing in the field

- Bury the moisture probes at about 15 cm in firm contact with the soil, with no air gap. Seal the board edge and cable joint with epoxy or conformal coating.
- Put the NPK sensor in undisturbed soil near the probes.
- The electronics box goes above ground on a pole, shaded if possible, with a breather plug. Cable glands on every entry, with a drip loop in each cable.
- Mount the antenna upright, clear of metal and as high as practical; the radio range depends on it. Keep the antenna cable short.
- Face the panel south, tilted about the site latitude (Tirupati is about 13.6 degrees), clear of shade.
- Stake and label the plot, record the GPS position and photograph the install. Protect against animals and theft.

## 8. Behaviour to expect

- **Lost messages are not retried.** The node sends unconfirmed uplinks, so a message the gateway misses is gone. The server should treat a reading older than a few hours as stale rather than use it (to add to the engine). A later version can send a confirmed uplink every Nth message.
- **Class A:** the node only receives right after it sends, so changing its settings from the server is slow. This version does not act on downlinks.
- **Sessions:** the node keeps its LoRaWAN session in RTC memory and the join nonces in flash, so it does not rejoin on every wake. After a power loss it rejoins automatically.

## 9. Acceptance tests before any farm trial

These pass marks are suggestions of ours; agree them with your agronomist.
- Two weeks outdoors with no manual reset: the node keeps reporting, the battery stays above the cut-off, no water gets in.
- At least about 90% of expected uplinks arrive at the server over those two weeks, with the gateway powered the whole time.
- Moisture agrees with the oven-dry check within about 3 percentage points at three wetness levels.
- A removed probe shows up as failed, and the server's sensor-health check flags it.
- NPK agrees with the lab after calibration, or the node is documented as moisture-only.
- Range: measure signal strength at the real field positions, not only at the bench.

## 10. Safety and compliance

- Lithium cells need a protection circuit, a fuse on the positive wire and charging that matches the chemistry. A sealed box in the sun gets hot; Li-ion should not be charged much above about 45 degrees C, and LiFePO4 copes better. Never short or puncture a cell.
- Switch off and disconnect the battery before changing wiring; keep 12 V parts away from 3.3 V signals.
- Gateway mast and antenna: earthing and lightning protection are mandatory; see the gateway guide.
- Check the band and approval rules in section 1 before deploying or selling devices. Data from farms is personal data once it is tied to a person; follow the data-protection law when you add accounts.

## 11. Troubleshooting

| Symptom | Likely cause |
|---|---|
| Radio init fails | SPI wires, 3.3 V supply, reset pin, wrong module type |
| Join never succeeds | No gateway in range, wrong band (not IN865), wrong keys, device registered with the wrong LoRaWAN version or region |
| Join works, nothing on the server | Network server integration URL or token wrong; uplink port is not 10; check the server's response code |
| Server returns 401 | Token differs from `KM_INGEST_TOKEN` |
| Server returns 422 | Payload is not 21 bytes or has the wrong version |
| Moisture always failed | Probe unplugged or shorted, wrong ADC pin, sensor power switch off |
| Moisture jumps around | Poor soil contact, unsealed board, long unshielded cable |
| NPK silent | Wrong baud rate or registers, A and B swapped, no supply, direction pin wrong |
| Many missed uplinks | Weak signal (move the antenna or gateway), node too close and overloading the gateway, gateway power or backhaul down |
| Battery drains fast | Dev-board sleep current, a sensor rail not switching off, repeated failed joins |

## 12. What is not tested yet

- All hardware behaviour: wiring, sleep current, radio range, session restore after sleep, NPK reading and the power figures.
- The firmware has **not been compiled**: I started a build, but the ESP32 toolchain download did not finish. Expect a few compile errors on the first `pio run`. The code follows RadioLib 7.8.1's published interface (checked against its header: `IN865`, `beginOTAA`, `loadBuffers`, `activateOTAA`, `sendReceive` and the persistence callbacks).
- The uplink body formats for ChirpStack v4 and The Things Stack were checked against their documentation; check them against the version you install.

## 13. After the pilot

Move from breadboard to a small PCB, add confirmed uplinks and remote setting changes, add a second gateway for redundancy, add alerts for silent nodes and stale readings, and design the node for easy replacement in the field.
