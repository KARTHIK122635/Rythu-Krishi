# Alternative node firmware: 4G modem on every node

Kept for reference. The chosen design is the LoRaWAN node in `../firmware_lora/`, which needs no SIM per node. Use this one only where there is no way to run a village gateway and every farm has good 4G signal. It posts JSON to `/api/ingest`. Status: not compiled, not tested on hardware. The pin numbers differ from the LoRa node (see `src/config.h`).
