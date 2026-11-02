# Village gateway and network server: setup guide

Status: **design only. Nothing here has been built or tested on real hardware.** The server bridge that receives uplinks (`backend/app/lorawan.py`) is tested. Everything about gateway hardware, range and the network server setup is guidance to follow and verify.

## 1. What the gateway does

A LoRaWAN gateway is a radio that listens on several channels at once and forwards every frame it hears, unchanged, to a **network server** over the internet. It cannot read the data: the network server checks and decrypts each frame, then forwards the decoded message to our backend.

```
nodes (865 MHz) -> gateway (antenna on a mast) -> 4G or wired link -> network server -> our backend
```

One gateway can serve many nodes in line of sight. Two gateways covering the same area add redundancy.

**Decision: self-host ChirpStack for the pilot.** The ready-to-adapt server kit, with the step-by-step set-up, is in `deploy/` (see `deploy/README.md`). It is written from ChirpStack's official example and documentation but has not been run yet. The rest of this guide stays valid; steps 3 and 4 below are described in more detail there.

## 2. Choose a network server

| | ChirpStack (self-hosted) | The Things Stack (hosted) |
|---|---|---|
| Cost | Free software; you pay for a small cloud server and its upkeep | Free community tier with limits; paid plans exist |
| Control | Full: no airtime fair-use cap, your data stays with you | Fair-use airtime limit per device on the community network |
| Effort | Someone must install, secure, update and back it up | Little setup, but you depend on their service |
| Our advice | **Use for the pilot** if you have someone to maintain it | Good for the first bench test |

Both forward uplinks to an HTTP address. Our bridge accepts either format.

## 3. Set-up steps (follow the vendor's own documentation for each screen)

1. **Gateway.** Install it, give it power and a backhaul link, set its region to the Indian 865-867 MHz plan (IN865), and register it on the network server. Confirm the server shows it "last seen" recently.
2. **Application and device.** Create an application, then register the node with **OTAA**: region IN865, class A. RadioLib's starter notes recommend registering the device as LoRaWAN 1.1.0 with an all-zero JoinEUI; let the console generate the DevEUI, AppKey and NwkKey. Give the device a short name made of letters, digits, dashes or underscores (for example `KM-01`); that name becomes the node ID in our readings.
3. **Keys.** Copy the DevEUI, AppKey and NwkKey into `hardware/firmware_lora/include/secrets.h` (kept out of git). Never commit keys. Use different keys for every node.
4. **Forwarding.** Add an HTTP integration (ChirpStack; its API definition confirms a headers list, JSON or Protobuf encoding, and a single event endpoint that receives `?event=up` and other event types) or a webhook for uplink messages (Things Stack) pointing at `https://<your-server>/api/lorawan/uplink`, with a custom header `X-KM-Token` carrying the value of `KM_INGEST_TOKEN`. ChirpStack also posts join and status events to the same address; the bridge ignores everything except uplinks on port 10.
5. **Check.** Power the node, watch the live view for the join and the first uplink, then look at `data/readings.jsonl` or `GET /api/nodes/<name>/latest`.

Always use HTTPS between the network server and our backend, because the token travels in the header.

## 4. Where to put the gateway

- **High, with clear line of sight** to the area it serves. Height matters more than transmit power. Vegetation, buildings and hills reduce range, and crops grow taller through the season.
- Keep the antenna cable as short as you can; each metre of cable loses signal.
- Away from metal sheds, power lines and other transmitters.
- A **walk test** before fixing anything: carry a node (or a handheld tester) around the farms and note the signal strength and signal-to-noise ratio at each spot, then choose the mast position from the map. Do not trust a range figure from a brochure.
- Power: the gateway draws far more than a node. Mains with a backup battery is the most reliable; solar needs a properly sized panel and battery from the gateway's datasheet.
- Safety: **earth the mast, fit a lightning arrestor**, use a weatherproof box, and get the owner's permission to mount it. Take advice from an electrician.

## 5. Capacity

Each node sends 48 messages a day. Time on air per message is shown by `python hardware/tools/lora_airtime.py`. The share of one channel in use is roughly:

`nodes x uplinks per day x airtime per message / 86,400`

Example: 100 nodes at SF9 (about 0.25 s) is `100 x 48 x 0.25 / 86,400`, about 1.4% of one channel. The default IN865 plan has three channels (865.0625, 865.4025 and 865.985 MHz per The Things Network's frequency-plan page), so the load is spread across them and collisions are rare at this scale. Capacity is not the limit; coverage and the fair-use cap on a public network are.

## 6. Security

- Each node has its own AES-128 keys; frames are encrypted and signed.
- Keep keys out of git and out of chat. Keep the network server patched and behind HTTPS and a strong login.
- The bridge needs `KM_INGEST_TOKEN` set in production; without it anyone who finds the address can post fake readings.
- Physically secure the gateway (locked box, hidden cables) where theft is a risk.

## 7. Monitoring

Add as you grow: an alert when a node has been silent for several hours, when its battery is low, or when the gateway stops reporting; and a stale-reading rule in the engine so old data is never used for advice.

## 8. Costs and unknowns

`gateway_bom.csv` lists the parts. None of them is priced in the deck. Get quotes for the gateway, mast, antenna, power, SIM, and the server or its hosting, and add them to the business case divided by the number of farms each gateway serves.

## 9. Open questions to resolve before buying

- Does the gateway you choose need any approval to sell or operate in India?
- What is the real range in your terrain and crops? (Walk test.)
- Who maintains the network server, and what happens when it is down?
- Does the community network's fair-use limit suit a node at the edge of range?
