"""Rule-based bilingual (Telugu + English) Q&A helper for Farmer Mode.

Answers agricultural questions strictly from the authoritative Kisan Mitra
decision output, crop parameters, and weather forecast without inventing data
or requiring an external LLM.
"""
from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import APIRouter
from pydantic import BaseModel, Field

from .crops import CROPS

router = APIRouter()


class AskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=400)
    lang: str = Field(default="te", pattern="^(te|en)$")
    crop: str = Field(default="paddy")
    decision: Optional[Dict[str, Any]] = None
    advice: Optional[Dict[str, Any]] = None
    provenance: Optional[Dict[str, Any]] = None


def detect_intent(question: str) -> str:
    q = question.lower().strip()
    # Rain / weather
    if any(w in q for w in ("వర్ష", "వాతావరణ", "ఎండ", "వాన", "rain", "weather", "forecast", "varsham", "cloud", "sun")):
        return "rain"
    # Fertiliser / nutrients
    if any(w in q for w in ("ఎరువ", "యూరియా", "డిఏపి", "పొటాష్", "పోషక", "fert", "urea", "dap", "mop", "npk", "eruvu", "nutrient")):
        return "fertilizer"
    # Water / irrigation
    if any(w in q for w in ("నీరు", "నీళ్ళు", "నీటి", "పంపు", "తడి", "పెట్టాలా", "water", "irrigat", "pump", "moisture", "neeru")):
        return "irrigation"
    # Help / technician
    if any(w in q for w in ("సహాయ", "అధికారి", "నిపుణ", "help", "officer", "kvk", "technician", "support")):
        return "help"
    # Crop / field status
    return "status"


def _provenance_note(provenance: Optional[Dict[str, Any]]) -> Dict[str, str]:
    p = provenance or {}
    if p.get("sensor_source") in ("missing", "stale") or p.get("sensor_stale"):
        return {
            "te": "గమనిక: పొలం సెన్సార్ సమాచారం తాజాగా లేదు, కాబట్టి నీరు/ఎరువు ఖచ్చితమైన మోతాదు చెప్పలేము.",
            "en": "Note: Field sensor data is missing or outdated, so exact water/fertiliser quantities are withheld.",
        }
    if p.get("is_demo") or p.get("sensor_source") == "simulated":
        return {
            "te": "గమనిక: ఇది నమూనా (DEMO) సెన్సార్ సమాచారం ఆధారంగా చూపిస్తున్న సలహా. పొలంలో వాడే ముందు వ్యవసాయ నిపుణుల సలహా తీసుకోండి.",
            "en": "Note: This answer uses simulated DEMO sensor data. Consult an agricultural expert before field use.",
        }
    return {
        "te": "గమనిక: ప్రస్తుత పంట విలువలు పరిశీలన స్థాయిలో ఉన్నాయి; తుది నిర్ణయం మీది.",
        "en": "Note: Crop parameters require local agronomist validation; the final decision stays yours.",
    }


def answer_question(req: AskRequest) -> Dict[str, Any]:
    intent = detect_intent(req.question)
    d = req.decision or {}
    adv = req.advice or {}
    prov = req.provenance or {}
    note = _provenance_note(prov)
    sensor_unavailable = (
        not d
        or prov.get("sensor_source") in ("missing", "stale")
        or bool(prov.get("sensor_stale"))
        or (d.get("sensor_health") or {}).get("status") == "insufficient"
    )
    irr = d.get("irrigation") or {}
    nut = d.get("nutrients") or {}
    wref = d.get("weather_ref") or {}
    msgs = {m.get("domain"): m for m in (adv.get("messages") or [])}
    crop_info = CROPS.get(req.crop, CROPS["paddy"])

    if intent == "help":
        return {
            "intent": "help",
            "tone": "info",
            "answer_te": "సహాయం కావాలంటే మీ గ్రామ వ్యవసాయ సహాయకుడిని (RBK / KVK) లేదా టెక్నీషియన్‌ని సంప్రదించండి. మీరు 'సహాయం కావాలి' బటన్ నొక్కితే మీ అభ్యర్థన నమోదవుతుంది.",
            "answer_en": "For help, please contact your local KVK / RBK agricultural officer or field technician. Tapping 'Need Help' logs your request.",
            "provenance_note": note,
        }

    if intent == "rain":
        rain24 = wref.get("rain_24h_mm", irr.get("rain_next_24h_mm"))
        rain48 = wref.get("rain_48h_mm", nut.get("rain_next_48h_mm"))
        tmax = wref.get("tmax_today")
        if rain24 is None:
            return {
                "intent": "rain",
                "tone": "warn",
                "answer_te": "ప్రస్తుతం వాతావరణ సమాచారం అందుబాటులో లేదు. ఇంటర్నెట్ లేదా IMD సమాచారాన్ని సరిచూడండి.",
                "answer_en": "Weather forecast data is not available right now. Please check connectivity or IMD entry.",
                "provenance_note": note,
            }
        w_src_te = "లైవ్ వాతావరణ అంచనా" if wref.get("live") else "నమూనా వాతావరణం (DEMO)"
        w_src_en = "live forecast" if wref.get("live") else "simulated weather (DEMO)"
        if rain24 >= 8.0 or (rain48 is not None and rain48 >= 15.0):
            te = f"{w_src_te} ప్రకారం, వచ్చే 24 గంటల్లో సుమారు {rain24} మి.మీ. మరియు 48 గంటల్లో {rain48} మి.మీ. వర్షం అవకాశం ఉంది. గరిష్ఠ ఎండ {tmax}°C."
            en = f"Based on the {w_src_en}, about {rain24} mm rain is expected in 24 h and {rain48} mm in 48 h (high {tmax}°C)."
            tone = "info"
        else:
            te = f"{w_src_te} ప్రకారం, వచ్చే 24 గంటల్లో పెద్దగా వర్షం లేదు ({rain24} మి.మీ.). గరిష్ఠ ఉష్ణోగ్రత {tmax}°C వరకు ఉండవచ్చు."
            en = f"Based on the {w_src_en}, little or no rain is expected in the next 24 h ({rain24} mm), with highs around {tmax}°C."
            tone = "good"
        return {"intent": "rain", "tone": tone, "answer_te": te, "answer_en": en, "provenance_note": note}

    if sensor_unavailable:
        rain24 = wref.get("rain_24h_mm")
        wx_extra_te = f" వాతావరణం ప్రకారం 24 గంటల్లో {rain24} మి.మీ. వర్షం అంచనా ఉంది." if rain24 is not None else ""
        wx_extra_en = f" Forecast shows {rain24} mm rain in the next 24 h." if rain24 is not None else ""
        return {
            "intent": intent,
            "tone": "warn",
            "answer_te": f"మీ {crop_info['name_te']} పొలం సెన్సార్ రీడింగ్‌లు ఇప్పుడు సరిగా లేవు లేదా తాజాగా లేవు. అందుకే నీరు, ఎరువు ఖచ్చితమైన మోతాదు చెప్పలేము. దయచేసి సెన్సార్ తనిఖీ చేయండి.{wx_extra_te}",
            "answer_en": f"Field sensor readings for your {crop_info['name_en']} plot are missing, stale, or unreliable, so exact water or fertiliser doses cannot be recommended safely.{wx_extra_en}",
            "provenance_note": note,
        }

    if intent == "irrigation":
        wm = msgs.get("water") or {}
        te = f"{wm.get('te', {}).get('text', '')} {wm.get('te', {}).get('why', '')}".strip()
        en = f"{wm.get('en', {}).get('text', '')} {wm.get('en', {}).get('why', '')}".strip()
        tone = "bad" if irr.get("action") == "irrigate_now" else ("warn" if irr.get("action") == "irrigate_evening" else "good")
        return {"intent": "irrigation", "tone": tone, "answer_te": te, "answer_en": en, "provenance_note": note}

    if intent == "fertilizer":
        nm = msgs.get("nutrient") or {}
        if not nm:
            return {
                "intent": "fertilizer",
                "tone": "warn",
                "answer_te": "నేల పోషకాల (NPK) సమాచారం అందుబాటులో లేదు. సాయిల్ హెల్త్ కార్డు లేదా టెక్నీషియన్ సహాయం తీసుకోండి.",
                "answer_en": "Soil nutrient (NPK) data is not available. Please check your Soil Health Card or ask a technician.",
                "provenance_note": note,
            }
        te = f"{nm.get('te', {}).get('text', '')} {nm.get('te', {}).get('why', '')}".strip()
        en = f"{nm.get('en', {}).get('text', '')} {nm.get('en', {}).get('why', '')}".strip()
        tone = "info" if nut.get("action") == "hold_rain" else ("warn" if nut.get("action") == "apply" else "good")
        return {"intent": "fertilizer", "tone": tone, "answer_te": te, "answer_en": en, "provenance_note": note}

    # status / overall crop condition
    primary_te = (adv.get("te") or {}).get("text") or ""
    primary_why_te = (adv.get("te") or {}).get("why") or ""
    primary_en = (adv.get("en") or {}).get("text") or ""
    primary_why_en = (adv.get("en") or {}).get("why") or ""
    dev = msgs.get("device")
    dev_te = f" గమనిక: {dev['te']['text']}" if dev else ""
    dev_en = f" Device alert: {dev['en']['text']}" if dev else ""
    code = d.get("primary", "wait")
    tone = "bad" if code in ("irrigate_now", "no_data") else ("warn" if code in ("irrigate_evening", "fert_apply", "check_sensor") else "good")
    return {
        "intent": "status",
        "tone": tone,
        "answer_te": f"{crop_info['name_te']} పంట పరిస్థితి: {primary_te} {primary_why_te}{dev_te}".strip(),
        "answer_en": f"{crop_info['name_en']} status: {primary_en} {primary_why_en}{dev_en}".strip(),
        "provenance_note": note,
    }


@router.post("/api/farmer/ask")
def farmer_ask(req: AskRequest):
    return answer_question(req)
