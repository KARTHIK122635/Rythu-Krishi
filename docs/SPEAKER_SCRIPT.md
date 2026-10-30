# Kisan Mitra: what to say (separate from the presentation)

Team KriSNaY, Apollo University. About 7 to 8 minutes for the 8 slides, plus 2 to 3 minutes for the live demo. Speak naturally; the lines below are a guide, not a text to read out.

**Say honestly, every time:** Kisan Mitra is a **working prototype**. Sensors are **simulated**, the engine is **rule-based** (FAO-56 water balance), the crop values are **illustrative**, the Telugu is **template-based and not yet reviewed by a native speaker**, and the impact figures are **estimates** to be validated in a pilot. Machine learning (LSTM, XGBoost), Bhashini voice, SMS gateway and a database are **planned, not built**. The AI **advises**; the farmer **decides**.

**Controls:** arrow keys move slides, **O** overview, **C** the full live console, **F** full screen.

---

## Slide 1: Cover (20 s)

**Say:** "Good morning. We are Team KriSNaY from Apollo University: Kavya, Yeswanth, Anandha, Naveen and Sriroop. Our project is Kisan Mitra, an AI advisor for soil and water, for small farmers in Chittoor and Tirupati."

**Do:** nothing. Wait for the audience, then press right arrow.

---

## Slide 2: Challenge and solution (1 min 15 s)

**Say:**
- "About 86% of India's farm holdings are small or marginal, under two hectares (Agriculture Census 2015 to 16, quoted by PIB). They decide on water and fertiliser by habit, because soil, water and weather data are in separate places."
- "The signs are in the data. NITI Aayog's 2015 paper says India uses two to three times the water per tonne of grain used in China, Brazil or the USA, and that irrigation takes 84% of available water. The Central Groundwater Board rated 16.2% of assessment units over-exploited. And a NIAP study puts Andhra Pradesh among six states using more nitrogen than the best mix." Say that these figures are from 2015. (Tap a card to show its source.)
- "Take a one-acre paddy farm. Drag the slider: at 30% over-use that is about 14.6 lakh litres a season. This is an illustration, not a measurement."
- "Kisan Mitra does three things. It **reads** moisture, nutrients, the 72-hour forecast and the Soil Health Card values. It **advises** when to irrigate and how much, which fertiliser and when, and it flags sensor data it does not trust. And the farmer **gets** one clear suggestion in Telugu, by voice, SMS or app, with the reason. The final decision stays with the farmer."
- "It is software first. It works with any low-cost sensor, and even without one, from weather, crop and Soil Health Card data. The 9,100 rupee solar sensor node is an optional upgrade."

**Do:** tap one stat card, drag the farm-size slider once.

**If asked where 30 to 40% comes from:** "It is from our project brief. We have not yet attached a published source, so we call it an estimate."

---

## Slide 3: Architecture and the AI engine (1 min)

**Say:**
- "Five layers: data sources, data layer, AI engine, decide and explain, delivery."
- "In the AI engine there are three parts: the irrigation forecaster, the nutrient advisor and the sensor health monitor."
- "I want to be clear about what is built. Tap any item and it shows working, partial or planned. What works today is the full decision engine in a browser, with simulated sensors, the 72-hour forecast chart, NPK advice, anomaly checks, Telugu and English messages and an SMS view. What is planned is the production stack: FastAPI, XGBoost and an LSTM trained on pilot data, a time-series database, Bhashini Telugu voice and a real SMS gateway."
- "There is a feedback loop: the farmer taps Done or Skip, and anonymised results help improve the model each season. The AI advises, the farmer decides."

**Do:** tap "Irrigation Forecaster", then one "planned" item such as "Telugu voice (Bhashini)".

---

## Slide 4: Product tour (1 min, then the demo)

**Say:** "This is a miniature of our real console, running the same engine. On the left the field inputs, in the middle what the AI computes, on the right what the farmer sees."

**Do:** pick **Dry spell**, then press the **English / SMS** toggle, then press **C** to open the full console for the live demo (see below).

---

## Slide 5: The three AI features (1 min 15 s)

**Say:**
- **Irrigation:** "The engine uses the crop water-use model from FAO-56 plus the 72-hour rain forecast. It suggests irrigating only if soil moisture will fall below the refill point within 24 hours **and** less than 8 mm of useful rain is due. Drag the rain slider: at 8 mm or more it says skip. That is water saved."
- **Nutrient:** "Nitrogen is low, so it suggests a dose, capped at ICAR-style split limits so it never over-applies. Now add rain: at 15 mm in 48 hours the advice becomes wait, because the fertiliser would wash away."
- **Sensor health:** "Break probe P2 so it reads about 2%. The monitor flags it and excludes it, so the farmer is never told to flood a wet field. If no probe is trustworthy, it gives no advice at all."

**Do:** use the three tabs in order; one slider move per tab is enough.

**Caveat to say once:** "The limits and crop values here are illustrative placeholders. They must be checked with an agronomist before any field use."

---

## Slide 6: Impact and the SDGs (1 min)

**Say:**
- "These are estimates per acre per season for paddy, compared with usual practice, and the calculator shows its working: about 14.6 lakh litres of water, about 25 kg of urea, roughly 300 kWh of pumping energy and about 0.3 tonnes of CO2e. Change the assumptions yourself: water saved, borewell lift, pump efficiency."
- "At scale, slide the farm count to see the total. A pilot will replace these assumptions with measurements."
- "This supports seven UN goals: zero hunger, clean water, responsible consumption, climate action and life on land, plus affordable energy and poverty reduction. Tap a goal to see how we would measure it."

**Do:** move one assumption slider, move the farm count, tap two SDG chips.

---

## Slide 7: Business case and feasibility (1 min)

**Say:**
- "The optional sensor kit costs about 9,100 rupees per field: a 5,000 rupee NPK sensor, solar panel, LoRa and GSM module, a controller and probes."
- "NPK sensors are the costly part, so farms in a cooperative can share one: at five farms the kit falls to about 5,100 rupees per farm."
- "Savings depend on the pump. With a diesel pump, about 11,700 rupees per acre per season, so payback within one season. With free power, about 5,700 rupees, so around one and a half seasons. The chart marks the payback point. These are estimates."
- "On feasibility we assess five fronts for a half to two-acre farm in Chittoor. Tap each one for our assessment, including the risks."

**Do:** switch Diesel to Free power; move the "farms sharing one probe" slider; tap two feasibility chips.

---

## Slide 8: Path to scale and how we will prove it (1 min)

**Say:**
- "Pilot, district, state. First, 10 farms near Tirupati. Then 1,000 farms in Chittoor through farmer producer organisations. Then Andhra Pradesh with scheme partners such as PM-KUSUM, PMKSY Per Drop More Crop and the Soil Health Card programme. Please check the scheme details on the official sites; we cite them as pointers."
- "We will prove it with a one-season trial: two Kisan Mitra plots and one control plot on the same farm, measuring water with a flow meter, fertiliser, yield and sensor versus lab NPK readings. Success means at least 25% water saving and 15% less fertiliser, with no yield loss."
- "Try it: enter measured results and the checker tells you whether each criterion is met."
- "What we need next: a KVK or FPO partner for pilot farms, an agronomist from ANGRAU to validate crop values, and a native Telugu reviewer for the messages."
- "Thank you. ధన్యవాదాలు."

**Do:** enter a sample set of results in the checker, then press **Try the live demo** if you want to end on the console.

---

# Live demo: speaker notes (about 2 to 3 minutes)

Open the console with **C** from the deck, or open `dist/kisan-mitra-console.html`. The clock is simulated and runs one hour every 2 seconds; press **Pause** before you begin so the numbers stay still.

| Step | Do | Say |
|---|---|---|
| 1. Layout | Point left, middle, right. | "Left: the field and its sensors, simulated here. Middle: the weather and the water forecast. Right: the advice the farmer gets." |
| 2. Dry spell | Click **Dry spell**. Point at the red box. | "Moisture is about to fall below the refill point, so it suggests irrigating, and gives the litres and the minutes to run the pump. The graph shows the forecast with and without the advice." |
| 3. Phone | Point at the phone, then toggle **English** and back to **తెలుగు**. | "The farmer gets the action and the reason, in Telugu or English. They tap Done or Skip. The Telugu is template-based and still needs native review." |
| 4. SMS | Point at the SMS box. | "The same advice as an SMS for a basic phone. The counter shows the Telugu SMS length." |
| 5. Rain coming | Click **Rain coming**. | "Same dry field, but 20 mm of rain is due. It says skip irrigation and shows the water saved." |
| 6. Fertiliser | Click **Low N + heavy rain**. Point at the Nutrient Advisor. | "Nitrogen is low, but heavy rain is due in 48 hours, so it says wait. No fertiliser is washed away." |
| 7. Sensor | Click **Faulty sensor**. Point at Sensor Health. | "Probe C reads a flat 3.2% while A and B agree. It is flagged and excluded, and the farmer gets a check-sensor alert." |
| 8. Live weather | Click **Live** in the weather card. | "Live mode pulls a real forecast from Open-Meteo, and every message says which forecast it used." |
| 9. IMD | Click **IMD**. | "The official IMD district forecast can be entered from the bulletin. IMD's API needs credentials, so we do not scrape it, and the values are entered by hand for now. We treat IMD's rain category with a cautious bound for each decision." |
| 10. Theme | Click **Dark**, then **Light**. | "Light and dark modes for sun or night." |
| 11. Impact | Scroll to the impact panel. | "The impact panel updates as the farmer follows advice. These are estimates for the pilot to validate." |

**If the Live forecast fails (no internet):** "The console falls back to the simulated forecast and shows a warning. The advice engine is unchanged." Then continue.

**AccuWeather:** only say "supported through its official API when a key is set". We have **not tested it with a live key**, so do not demo it.

---

# Questions you may get, and honest answers

- **Is the AI actually machine learning?** "Today the engine is rule-based, using the FAO-56 water-balance model and ICAR-style dose limits. We plan to train an LSTM moisture forecaster and an XGBoost nutrient model on pilot data."
- **Does it use real sensors?** "Not yet. The demo sensors are simulated. The design takes readings from ESP32 and LoRa nodes, and a pilot would use them."
- **Why not use IMD data directly?** "IMD's API needs credentials and approval. Until we have access, farmers or KVK officers can enter the official bulletin, and the engine uses it."
- **How accurate is the Telugu?** "It is template-based and has not been reviewed by a native speaker. We will do that before any farmer sees it."
- **Are the saving figures proven?** "No, they are estimates from our brief and from standard formulas. The pilot is designed to measure them, with a control plot."
- **Does it replace the farmer's judgement?** "No. It advises with a reason. The farmer decides, and Done or Skip feedback teaches the system."
- **What about the name?** "'Kisan e-Mitra' is an existing government chatbot, so we need to check for a name clash before launch."
- **How does it make money?** "An optional sensor kit with shared NPK probes, and rental through cooperatives. The software itself works without the kit."
