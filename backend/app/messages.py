"""Farmer-facing advice text (Telugu + English) built from an engine decision.

Telugu is simple, spoken-style. ALL TELUGU STRINGS NEED REVIEW BY A NATIVE SPEAKER
(ideally a farmer or KVK extension officer) before any field use.
"""
from __future__ import annotations

import math
from datetime import datetime
from typing import Dict, List

PRODUCT_NAMES = {
    "urea": {"en": "Urea", "te": "యూరియా"},
    "dap": {"en": "DAP", "te": "డి.ఏ.పి."},
    "mop": {"en": "MOP (potash)", "te": "ఎం.ఓ.పి. (పొటాష్)"},
}
NUTRIENT_NAMES = {
    "N": {"en": "nitrogen", "te": "నత్రజని"},
    "P": {"en": "phosphorus", "te": "భాస్వరం"},
    "K": {"en": "potash", "te": "పొటాష్"},
}
BUTTONS = {"en": {"done": "Done", "skip": "Skip"}, "te": {"done": "అయింది", "skip": "వద్దు"}}
DAY_TE = {0: "ఈ సాయంత్రం", 1: "రేపు సాయంత్రం"}
DAY_EN = {0: "this evening", 1: "tomorrow evening"}


def _clock(iso: str) -> str:
    return datetime.fromisoformat(iso).strftime("%-I:%M %p")


def _sms(lang: str, text: str, why: str) -> dict:
    body = f"Kisan Mitra: {text} {why}" if lang == "en" else f"కిసాన్ మిత్ర: {text} కారణం: {why}"
    # GSM-7 for English (160 / 153), UCS-2 for Telugu (70 / 67).
    single, multi = (160, 153) if lang == "en" else (70, 67)
    n = len(body)
    return {"text": body, "chars": n, "segments": 1 if n <= single else math.ceil(n / multi)}


def build_advice(decision: dict, field: dict) -> dict:
    """Return {code, en:{title,text,why}, te:{...}, sms:{en,te}, buttons}."""
    code = decision["primary"]
    irr, nut, health = decision["irrigation"], decision["nutrients"], decision["sensor_health"]
    en: Dict[str, str]
    te: Dict[str, str]

    if code in ("irrigate_now", "irrigate_evening"):
        m, l = irr["pump_minutes"], f'{irr["litres"]:,}'
        if code == "irrigate_now":
            en = {"title": "Irrigate now",
                  "text": f"Irrigate now. Run the pump for {m} minutes ({l} litres).",
                  "why": "Soil moisture is very low and no useful rain is due."}
            te = {"title": "ఇప్పుడే నీరు పెట్టండి",
                  "text": f"ఇప్పుడే నీరు పెట్టండి. పంపు {m} నిమిషాలు నడపండి ({l} లీటర్లు).",
                  "why": "నేలలో తేమ బాగా తగ్గింది, వర్షం రాదు."}
        else:
            off = irr["start_day_offset"]
            t = _clock(irr["start_time"])
            h = irr["hours_to_refill"]
            en = {"title": f"Irrigate {DAY_EN[off]}",
                  "text": f"Irrigate {DAY_EN[off]} at {t}. Run the pump for {m} minutes ({l} litres).",
                  "why": f"Soil moisture will drop below the safe level in about {h} hours and no useful rain is due."}
            te = {"title": f"{DAY_TE[off]} నీరు పెట్టండి",
                  "text": f"{DAY_TE[off]} {t} కి నీరు పెట్టండి. పంపు {m} నిమిషాలు నడపండి ({l} లీటర్లు).",
                  "why": f"సుమారు {h} గంటల్లో నేలలో తేమ తగ్గిపోతుంది, వర్షం రాదు."}
    elif code == "wait_rain":
        mm = irr["rain_next_24h_mm"]
        en = {"title": "Do not irrigate - rain coming",
              "text": "Do not irrigate now. Rain is coming.",
              "why": f"About {mm} mm of rain is due in the next 24 hours."}
        te = {"title": "నీరు పెట్టకండి - వర్షం వస్తుంది",
              "text": "ఇప్పుడు నీరు పెట్టకండి. వర్షం వస్తుంది.",
              "why": f"24 గంటల్లో సుమారు {mm} మి.మీ. వర్షం వస్తుంది."}
    elif code == "check_sensor":
        ids = ", ".join(f["id"] for f in health["faulty"])
        en = {"title": "Check sensor",
              "text": f"Sensor {ids} is not working properly. Please check it.",
              "why": "Its readings do not match the other sensors, so we ignored it."}
        te = {"title": "సెన్సార్ చూడండి",
              "text": f"సెన్సార్ {ids} సరిగా పనిచేయడం లేదు. దయచేసి సెన్సార్ చూడండి.",
              "why": "ఈ సెన్సార్ రీడింగ్ మిగతా వాటితో సరిపోలడం లేదు, అందుకే దాన్ని లెక్కలోకి తీసుకోలేదు."}
    elif code == "no_data":
        en = {"title": "Sensors not working",
              "text": "We cannot give advice now. Please check your sensors.",
              "why": "No sensor is giving a reliable reading."}
        te = {"title": "సెన్సార్లు పనిచేయడం లేదు",
              "text": "ఇప్పుడు సలహా ఇవ్వలేము. దయచేసి సెన్సార్లు చూడండి.",
              "why": "ఏ సెన్సార్ నుంచీ సరైన రీడింగ్ రావడం లేదు."}
    elif code == "fert_apply":
        items_en = ", ".join(f'{PRODUCT_NAMES[d["product"]]["en"]} {d["kg_per_acre"]} kg' for d in nut["doses"])
        items_te = ", ".join(f'{PRODUCT_NAMES[d["product"]]["te"]} {d["kg_per_acre"]} కిలోలు' for d in nut["doses"])
        low_en = " and ".join(NUTRIENT_NAMES[d["nutrient"]]["en"] for d in nut["doses"])
        low_te = ", ".join(NUTRIENT_NAMES[d["nutrient"]]["te"] for d in nut["doses"])
        capped = any(d["capped"] for d in nut["doses"])
        en = {"title": "Apply fertiliser",
              "text": f"Apply {items_en} per acre.",
              "why": f"Soil {low_en} is low." + (" Dose is limited to a safe amount; repeat after 2-3 weeks if advised." if capped else "")}
        te = {"title": "ఎరువు వేయండి",
              "text": f"ఎకరాకు {items_te} వేయండి.",
              "why": f"నేలలో {low_te} తక్కువగా ఉంది." + (" ఒకేసారి ఎక్కువ వేయకూడదు, 2-3 వారాల తర్వాత మళ్ళీ చెబుతాము." if capped else "")}
    elif code == "fert_hold":
        mm = nut["rain_next_48h_mm"]
        en = {"title": "Hold fertiliser - heavy rain coming",
              "text": "Do not apply fertiliser now.",
              "why": f"About {mm} mm of rain is due within 48 hours. It would wash the fertiliser away."}
        te = {"title": "ఎరువు వేయకండి - భారీ వర్షం వస్తుంది",
              "text": "ఎరువు ఇప్పుడు వేయకండి.",
              "why": f"48 గంటల్లో సుమారు {mm} మి.మీ. వర్షం వస్తుంది. ఎరువు కొట్టుకుపోతుంది."}
    else:  # wait
        en = {"title": "All good - no action needed",
              "text": "No irrigation or fertiliser needed today.",
              "why": "Soil moisture is enough for the next 24 hours and nutrients are in range."}
        te = {"title": "అంతా బాగుంది - ఏమీ చేయక్కర్లేదు",
              "text": "ఈ రోజు నీరు, ఎరువు ఏమీ అవసరం లేదు.",
              "why": "రేపటి వరకు నేలలో తేమ సరిపోతుంది, పోషకాలు సరిగ్గా ఉన్నాయి."}

    return {
        "code": code,
        "en": en,
        "te": te,
        "sms": {"en": _sms("en", en["text"], en["why"]), "te": _sms("te", te["text"], te["why"])},
        "buttons": BUTTONS,
    }
