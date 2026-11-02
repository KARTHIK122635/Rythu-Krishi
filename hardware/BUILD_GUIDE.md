# Kisan Mitra field node KM-01: hardware build guide

Status: **first design, not yet built or tested on real hardware.** The server side (`/api/ingest`) and the calibration helper are tested; the wiring, firmware and power figures below are a starting design to be proved on your bench. Where a number is an assumption, it says so.

What you are building: a solar-powered box in the field that wakes every 30 minutes, reads three soil-moisture probes, an NPK sensor, air temperature and humidity and its own battery, sends one small JSON packet to the Kisan Mitra server over 4G, and goes back to sleep.

Files in this folder: `wiring.svg` (block wiring), `bom.csv` (parts), `firmware/` (ESP32 code, PlatformIO), `tools/simulate_node.py` (a fake node for testing the server) and `tools/fit_npk_calibration.py` (turns lab results into calibration numbers).

---

## 1. Decide the connection first

| Option | Good for | Cost and catch |
|---|---|---|
| **A. 4G modem on every node (recommended for the pilot)** | 10 to 20 farms. No gateway to install. | Each node needs a modem and a data plan. Check 4G signal at the field before anything else. |
| B. LoRa nodes plus one gateway per village | 100s of nodes, cheaper per node | Needs a gateway, its power and backhaul, and a bigger software build. Sensible after the pilot. The 865-868 MHz band is licence-exempt in India under the 2021 DoT rules for low-power short-range devices ([rule text](https://www.thc.nic.in/Central%20Governmental%20Rules/use%20of%20low%20power%20Equipment%20in%20the%20frequency%20band%20865%20to%20868%20MHz%20for%20Short%20Range%20Devices%20Exemption%20from%20Licence%20Rules,2021.pdf)); sources disagree on the power limit, so read the rule, and check whether commercial sale needs type approval. |
| C. Wi-Fi | Demos only | Farms rarely have Wi-Fi. |

The pilot design below uses option A. Avoid 2G-only modules. First walk to the plot with a phone and check that mobile data works at ground level.

## 2. How it fits together

```
solar panel -> charge controller -> battery -> fuse -> battery rail
battery rail -> ESP32 board (3.3 V)
             -> load switch Q1 -> 3 moisture probes + DHT22
             -> boost converter + switch Q2 -> NPK sensor -> RS485 transceiver -> ESP32
             -> load switch Q3 -> 4G modem -> mobile network -> server /api/ingest
```

See `wiring.svg` for pins. Every sensor is switched off between readings. That is the main way to make a small battery last.

**The packet** (matches the simulated feed in the console, plus a few fields):

```json
{"node":"KM-01","fw":"0.1","seq":42,"m":[33.6,32.9,null],"n":null,"p":null,"k":null,
 "nr":150,"pr":12,"kr":90,"ta":31.2,"rh":55,"bat":3.92,"rssi":-97}
```

`m` is soil moisture percent for each probe. A failed probe is **null**, never 0, so the sensor-health checks can catch it. `n`, `p`, `k` are in kg/ha (Soil Health Card units) and only appear after calibration; until then the node sends the raw `nr`, `pr`, `kr` in mg/kg.

## 3. Parts

The full list is in `bom.csv`. Things to know before you buy:

- **The deck's kit price (about ₹9,100) covers six items only:** ESP32, modem, three probes, DHT22, NPK sensor, and a panel with battery. The list also needs a charge controller, load switches, a 3.3 V RS485 transceiver, a boost converter, a fuse, an enclosure, cable glands, a mounting pole, sealing material, wiring and a SIM data plan. Those have no price in the deck, so the real kit cost is higher. Get quotes and update the business case.
- **NPK sensor:** buy one model, get its datasheet, and note the supply voltage, current draw, baud rate and register addresses. Tutorials disagree (for example on the default baud rate), so use your own datasheet.
- **Voltage levels:** the ESP32 is 3.3 V. Use a 3.3 V RS485 transceiver module, and never feed 5 V into a pin.

## 4. Power budget

Measure these on your bench with a USB power meter or a series ammeter; do not trust datasheet figures alone. The numbers below are **assumptions to be replaced by measurements**:

| Phase | Time | Average current (assumed) | Charge |
|---|---|---|---|
| Read sensors incl. NPK | 15 s | 150 mA | 0.63 mAh |
| Modem session | 45 s | 300 mA | 3.75 mAh |
| Deep sleep, everything switched off | about 1,740 s | 1 mA | 0.48 mAh |
| **Per 30-minute cycle** | | | **about 4.9 mAh** |

That is about 233 mAh a day (48 cycles), or about 0.86 Wh. A 2,500 mAh cell would last roughly 8 days with no sun after a 20% reserve. If you assume 4 peak-sun-hours and 60% system efficiency, the panel must supply about 0.36 W on average, so a 3 W panel leaves a wide margin. The weak points are usually the dev-board sleep current (often much higher than the chip alone), modem current peaks, and dust on the panel. If sleep current is 10 mA instead of 1, the daily draw almost triples.

## 5. Build order: prove each stage before adding the next

Use a breadboard first. Tool: `pio run` in `firmware/` builds, `pio run -t upload` flashes, `pio device monitor` shows the serial log.

1. **ESP32 alone.** Flash the firmware with nothing connected. It should print readings (moisture NAN, battery near zero) and sleep. Measure sleep current. Fix it now if it is above your budget.
2. **Battery divider (GPIO36).** Connect 100k + 100k. Compare the printed battery voltage with a multimeter. Adjust `DIVIDER_RATIO` if they differ.
3. **Moisture probes.** Connect one probe at a time. Record the raw value in dry air and in a glass of water, per probe, into `MOISTURE_RAW_DRY` and `MOISTURE_RAW_WET` in `config.h`. Unplug a probe: it must report failed (NAN), not a number.
4. **DHT22.** Check temperature and humidity against a thermometer.
5. **Power gating.** Switch the sensor rail with Q1 and confirm the sensors draw nothing while asleep.
6. **NPK sensor.** Read its datasheet, set `NPK_BAUD` and the three register addresses, then set `NPK_REGISTERS_CONFIRMED` to 1. Put the sensor in a cup of damp soil and check you get plausible numbers. Wiring errors are the usual cause of silence.
7. **Modem.** Put in the SIM, set `APN`, and watch the serial log for network registration and signal. Test from the real plot.
8. **Server link.** Start the backend with a token, set `SERVER_HOST`, `SERVER_PORT` and `INGEST_TOKEN`, and watch `data/readings.jsonl`. Before the hardware is ready you can test the server with `python hardware/tools/simulate_node.py --token <token>`.
9. **Enclosure and install.** See section 7.
10. **Soak test.** Run on the bench in the sun for at least two weeks (section 8).

Server for step 8:

```bash
cd backend && KM_INGEST_TOKEN=choose-a-long-random-string ../.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Use HTTPS (`USE_TLS 1`) in the field. With `USE_TLS 0` the token travels unencrypted.

## 6. Calibration (do not skip: raw readings are not the truth)

**Moisture.** The two-point calibration (dry air, water) gives a rough percent. Check it in your soil: take a sample, weigh it, dry it in an oven at 105 degrees C until the weight stops changing, and weigh again. Water content by weight times the soil's bulk density gives volume percent. Compare that with the probe at several wetness levels. If the probe is off by more than your tolerance, adjust per probe. Cheap probes differ from each other, so calibrate each one.

**NPK.** This is the part to be most careful with.

- Cheap sensors report **mg/kg** but the engine works in **kg/ha**. For a 15 cm layer of typical soil, 1 mg/kg is roughly 2 kg/ha, but that depends on bulk density and depth. The factor in `config.h` is a placeholder.
- Collect at least 5 soils that span low to high, read each with the sensor, send the same soil to a Soil Health Card lab, and put the pairs in a CSV (`nutrient,sensor_mgkg,lab_kgha`). Run `python hardware/tools/fit_npk_calibration.py samples.csv`. It prints the `NPK_SCALE` and `NPK_OFFSET` lines and tells you if the fit is poor.
- If the correlation is weak, **do not use the sensor for that nutrient.** Keep `NPK_CALIBRATED 0`; the node then sends only raw numbers, and the engine falls back to the farmer's Soil Health Card values.
- Re-check at the start of each season. Cheap probes drift.

## 7. Installing in the field

- Bury the moisture probes at about 15 cm, in firm contact with the soil, with no air gap. Seal the board edge and cable joint with epoxy or conformal coating; the bare board edge is the usual failure.
- Put the NPK sensor in undisturbed soil near the probes. Moist soil improves contact.
- The electronics box stays above ground on a pole, shaded from direct sun if you can, with a breather plug so condensation can escape. Cable glands on every entry, with a drip loop in each cable.
- Face the panel south, tilted about the latitude of the site (Tirupati is about 13.6 degrees), clear of shade.
- Stake and label the plot and record the GPS position. Photograph the install.
- Protect against animals and theft: bury or conduit the cables and use a locked box if you can.

## 8. Acceptance tests before any farm trial

These pass marks are suggestions of ours, not standards; agree them with your agronomist.

- Two weeks outdoors with no manual reset: the node keeps reporting, the battery never falls below your cut-off, and no water gets in.
- At least about 95% of expected packets arrive (the node queues up to 4 unsent packets and retries).
- Moisture agrees with the oven-dry check within about 3 percentage points at three wetness levels.
- A removed probe shows up as null, and the server's sensor-health check flags it.
- NPK agrees with the lab after calibration, or the node is documented as moisture-only.

## 9. Safety

- Lithium cells need a protection circuit, a fuse on the positive wire, and charging that matches the chemistry. A sealed box in the sun can get hot; Li-ion should not be charged much above about 45 degrees C. LiFePO4 handles heat better.
- Never short or puncture a cell; do not charge a damaged one.
- Keep wiring dry and insulated. Switch off and disconnect the battery before changing wiring.
- Keep all 12 V parts away from the 3.3 V signals.

## 10. Compliance

- A SIM for a node may need registration with the operator; ask for an IoT or M2M plan.
- If you later use LoRa, see the band rule in section 1.
- Check whether the finished device needs any approval before you sell it. Take advice from a lawyer or the operator.
- Data from farms is personal data once it is tied to a person; follow the data-protection law when you add accounts.

## 11. Troubleshooting

| Symptom | Likely cause |
|---|---|
| Moisture always NAN | Probe unplugged or shorted, wrong ADC pin, sensor power switch not on |
| Moisture jumps around | Poor soil contact, unsealed board, long unshielded cable, low supply |
| NPK silent | Wrong baud rate or registers, A and B lines swapped, no supply, direction pin wrong |
| NPK values nonsense | Sensor in dry soil or air, not calibrated, wrong register map |
| Modem does not answer | No power (Q3), brown-out on supply, wrong TX/RX, wrong module macro in `config.h` |
| No network | No SIM data, wrong APN, no coverage at ground level, antenna not attached |
| Server returns 401 | Token differs from `KM_INGEST_TOKEN` |
| Server returns 422 | Packet out of range, for example moisture over 100 |
| Battery drains fast | Dev board sleep current, modem failing to attach and retrying, switch not cutting power |

## 12. What is not tested yet

- All hardware behaviour: wiring, sleep current, modem handling, NPK reading, and power figures.
- HTTPS from the modem (`TinyGsmClientSecure`) with your module.
- Long-term drift, enclosure sealing and animal or theft problems.

**The firmware has not been compiled yet.** I started a build, but the ESP32 toolchain is a large download and it did not finish, so expect to fix a few compile errors the first time you run `pio run`. The server side is covered by automated tests (`backend/tests/test_ingest.py`) and the simulator.

## 13. After the pilot

Move from breadboard to a small custom PCB, add LoRa and a village gateway if you need scale, add over-the-air updates, and design for easy field replacement. Do these only after the pilot proves the sensors are worth deploying.
