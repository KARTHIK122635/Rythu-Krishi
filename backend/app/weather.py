"""72-hour forecast from Open-Meteo (free, no API key). Verify terms at https://open-meteo.com."""
from __future__ import annotations

import json
import urllib.parse
import urllib.request
from datetime import datetime

# Tirupati
DEFAULT_LAT, DEFAULT_LON = 13.6288, 79.4192


def fetch_forecast(lat: float = DEFAULT_LAT, lon: float = DEFAULT_LON, timeout: float = 8.0) -> dict:
    qs = urllib.parse.urlencode({
        "latitude": lat, "longitude": lon,
        "hourly": "precipitation",
        "daily": "temperature_2m_max,temperature_2m_min",
        "forecast_days": 4, "timezone": "Asia/Kolkata",
    })
    with urllib.request.urlopen(f"https://api.open-meteo.com/v1/forecast?{qs}", timeout=timeout) as r:
        data = json.load(r)
    now = datetime.now().replace(minute=0, second=0, microsecond=0)
    idx = now.hour  # hourly series starts at 00:00 today
    rain = [float(x or 0.0) for x in data["hourly"]["precipitation"][idx: idx + 72]]
    rain += [0.0] * (72 - len(rain))
    return {
        "start": now,
        "tmax": data["daily"]["temperature_2m_max"][:3],
        "tmin": data["daily"]["temperature_2m_min"][:3],
        "rain_mm_hourly": rain,
        "source": "open-meteo",
    }
