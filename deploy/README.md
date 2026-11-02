# Kisan Mitra pilot server: ChirpStack + backend (self-hosted)

One small server runs everything the LoRaWAN design needs: **ChirpStack** (the network server for IN865), the **Kisan Mitra backend**, and **Caddy** for HTTPS.

**Status: written from ChirpStack's official `chirpstack-docker` example and its documentation; not yet run.** Docker is not installed on the machine where this was written, so the compose file has been checked for syntax and consistent variable names only. Try it on a throwaway server first.

```
village gateway --UDP 1700--> chirpstack-gateway-bridge --MQTT--> ChirpStack --HTTPS POST--> km-backend --> data/readings.jsonl
```

## 1. What you need

- A small Linux server with a public IP (a cloud VM). Our estimate: 1-2 vCPU and 2 GB of memory is enough for a pilot; watch it and resize. Get a price from your provider.
- Two DNS names that point at it, for example `chirp.yourdomain` and `api.yourdomain`.
- Docker with the Compose plugin installed.
- Someone who will keep it updated and backed up. A network server that is down loses every reading in the meantime, because nodes do not retry.

## 2. First start

```bash
git clone https://github.com/Sreeroop3003/kisan-mitra.git && cd kisan-mitra/deploy
cp .env.example .env        # then edit .env: your two host names and three generated secrets
docker compose up -d --build
docker compose ps           # every service should be "running"
docker compose logs -f chirpstack
```

Then open `https://chirp.yourdomain`. The first login is `admin` / `admin` (from ChirpStack's documentation): **change it at once**.

## 3. Configure ChirpStack (in the web interface)

1. **Gateway.** Gateways > Add. Enter the gateway ID (EUI) printed on the gateway. On the gateway itself, set the packet forwarder's server address to this server and port `1700` (UDP), and its region to IN865. The gateway should show "last seen" within a minute.
2. **Device profile.** Device profiles > Add. Region **IN865**. For the MAC version and regional-parameters revision, RadioLib's starter notes advise LoRaWAN 1.1.0 with RP002 1.0.4, class A, OTAA. Leave ADR on. Set the expected uplink interval to 1,800 seconds (our nodes report every 30 minutes).
3. **Application.** Applications > Add, for example `kisan-mitra`.
4. **HTTP integration** (inside the application). Add the HTTP integration with encoding **JSON**, the event endpoint `https://api.yourdomain/api/lorawan/uplink`, and a header `X-KM-Token` with the value of `KM_INGEST_TOKEN` from `.env`. ChirpStack's own API definition confirms that the integration has a headers list, an encoding setting and an endpoint, and that it adds the event type as `?event=up`. Our backend ignores the other events.
5. **Device.** Add a device in the application: name it `KM-01` (letters, digits, dashes only; it becomes the node ID), choose the device profile, enter the DevEUI, then on the Keys tab enter the network key and application key. The same values go into the node's `secrets.h`.
6. **Check.** Power the node. The device's Events tab shows the join and then uplinks. Then check `https://api.yourdomain/api/nodes/KM-01/latest` (send the `X-KM-Token` header).

## 4. Secure it before real use

- Firewall: allow only SSH (22), HTTP/HTTPS (80, 443) and UDP 1700. **Restrict UDP 1700 to the gateway's address** if it has a fixed one. UDP packet-forwarder traffic has no authentication, so anyone who can reach that port could send fake gateway frames. If the gateway's address changes (mobile data), use a gateway that supports the ChirpStack MQTT forwarder or Basics Station with TLS instead, and ask for help setting it up.
- SSH keys only, no password login, automatic security updates.
- Never expose the database, Redis or MQTT ports. The compose file does not publish them.
- Keep `.env` private and out of git. Rotate secrets if anyone who had them leaves.
- Use HTTPS everywhere (Caddy does this). The token travels in a header.

## 5. Backups and upgrades

- `./backup.sh` writes a database dump and a copy of the readings; run it daily from cron and copy the `backups` folder off the server.
- Upgrade: read ChirpStack's release notes, take a backup, then `docker compose pull && docker compose up -d --build`.
- Restore test: restore a backup onto a spare machine once before you need it.

## 6. Cost and effort (to quote, not to guess)

The server, DNS and a gateway SIM have recurring costs, and maintenance takes someone's time every month. Get real quotes and add them to the business case, divided by the number of farms served.

## 7. Known gaps

- The compose file and configuration have not been run (see the status above).
- The MQTT broker allows anonymous connections inside the Docker network only; do not publish it.
- One server is a single point of failure; there is no failover.
- Device registration is manual. For tens of nodes it is fine; for hundreds, script it with ChirpStack's API.
