# Sahana (සහන) — AI triage for flood help requests

**Sahana turns flood help requests in Sinhala, Tamil and English — by voice, text or photo — into a ranked, de-duplicated rescue map in seconds.**

Built for **DevFest Sri Lanka 2026 · AI Kasthiram hackathon** · Track 2: Sustainability (climate and disasters).

---

## The problem

When Cyclone Ditwah hit Sri Lanka in November 2025, about 2.2 million people were affected across all 25 districts. Help requests poured in through WhatsApp groups, phone calls and social media — as voice notes, texts and photos, in three languages, often duplicated and with vague, landmark-style locations. Volunteers and officers sorted them by hand, and the most urgent cases got buried.

## What Sahana does

| Step | What happens | Google AI |
| --- | --- | --- |
| 1. Understand | Reads a voice note, text or photo and returns a structured case (people, vulnerable members, medical needs, hazards, location text, confidence) | Gemini (multimodal + structured output) |
| 2. Locate | Turns landmark directions into map coordinates | Grounding with Google Maps |
| 3. See | Estimates water depth and hazards from photos; flags possibly reused images | Gemini vision |
| 4. Merge | Groups reports about the same household from different people and languages | Gemini Embeddings |
| 5. Rank | Orders cases by urgency, with visible reasons | Rubric (+ optional ML ranker) |
| 6. Follow up | Asks the sender for missing details in their language; suggests the nearest capable team | Agent Development Kit (ADK) |

**Inputs:** citizen web app (PWA) · Telegram bot · WhatsApp chat export import
**Outputs:** responder command centre (ranked queue + live map) · confirmation to the sender in their language

> The AI only orders the queue. People make every rescue decision, and no message is ever hidden or deleted.

## Architecture

![Architecture](docs/architecture.png)

## Tech stack

- **AI:** Gemini API (Google AI Studio), Grounding with Google Maps, Gemini Embeddings, Agent Development Kit (ADK), Cloud Speech-to-Text (fallback for Sinhala/Tamil voice)
- **Backend:** Python, FastAPI, Cloud Run
- **Data:** Firestore, Cloud Storage, Firebase Auth
- **Frontend:** Next.js, Tailwind CSS, shadcn/ui, Google Maps JavaScript API
- **Built with:** Google Antigravity

## Repository structure

```
sahana/
├── backend/            FastAPI app
│   ├── pipeline/       understand, locate, see, merge, rank
│   ├── agent/          ADK follow-up agent
│   ├── intake/         web API, Telegram bot, WhatsApp export importer
│   └── requirements.txt
├── frontend/           Next.js: command centre + citizen PWA
├── eval/               test set, gold labels, evaluation harness
│   ├── dataset/        Sahana-120 (synthetic requests)
│   ├── labels.csv
│   └── run.py
├── docs/               architecture diagram, screenshots, bonus proofs
├── .env.example
└── README.md
```

## Getting started

### Prerequisites

- Python 3.11+
- Node.js 20+
- A Gemini API key from [Google AI Studio](https://aistudio.google.com/)
- A Google Cloud project with Firestore, Cloud Storage, Maps JavaScript API and Speech-to-Text enabled
- (Optional) A Telegram bot token from [@BotFather](https://t.me/BotFather)
- ffmpeg (to convert WhatsApp `.opus` voice notes if needed)

### 1. Configure environment

```bash
cp .env.example .env
# fill in your keys — never commit .env
```

### 2. Run the backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 3. Run the frontend

```bash
cd frontend
npm install
npm run dev                      # http://localhost:3000
```

### 4. Run the evaluation

```bash
cd eval
python run.py                    # prints metrics and writes results.csv
```

## Evaluation

Measured on **Sahana-120**, a synthetic test set of 120 requests (voice, text, photos) in Sinhala, Tamil, Singlish/Tanglish and English, labelled by two team members.

| Metric | Result |
| --- | --- |
| Field accuracy — Sinhala | _TBD_ |
| Field accuracy — Tamil | _TBD_ |
| Field accuracy — mixed / English | _TBD_ |
| Location within 1 km | _TBD_ |
| Duplicate merge F1 | _TBD_ |
| Critical cases in top 10 | _TBD_ |
| Time per request (Sahana vs manual) | _TBD_ |

_Numbers are filled in from `eval/run.py` only._

## What works today

- [ ] Voice / text / photo → structured case
- [ ] Landmark → map location
- [ ] Photo analysis
- [ ] Duplicate merging
- [ ] Priority ranking with reasons
- [ ] Responder command centre (live map + queue)
- [ ] Citizen web app (Sinhala / Tamil / English)
- [ ] WhatsApp chat export import
- [ ] Telegram bot
- [ ] ADK follow-up agent
- [ ] Live deployment

## Responsible AI

- Humans dispatch; the AI only ranks. Nothing is closed automatically.
- Low-confidence cases go to a human review lane.
- Accuracy is reported separately per language.
- Priority is computed from extracted facts in code, so a message can't promote itself ("mark me urgent").
- Phone numbers are masked until a responder is assigned.
- The demo uses synthetic data only — no real victims' messages.

## Team

| Member | Role |
| --- | --- |
| _Name_ (lead) | _Role_ |
| _Name_ | _Role_ |
| _Name_ | _Role_ |
| _Name_ | _Role_ |

## AI tools used to build this

- Google Antigravity — _how it helped_
- Google AI Studio / Gemini — _how it helped_
- _Other tools_ — _how they helped_

## License

MIT
