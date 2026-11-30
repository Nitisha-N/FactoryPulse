# Factory Pulse

**Factory Pulse** is a voice-first, real-time emergency coordination and incident intelligence prototype built with React, TypeScript, and Vite.

Designed for high-stress industrial environments where operators may have both hands occupied, it enables spoken multilingual incident reporting (English, Hindi, Marathi), deterministic local rule-based extraction, live map and timeline coordination, responder acknowledgements, deduplicated incident updates, and automated post-incident reviews.

> **Important Prototype Disclaimer:** All incident extraction, affected-area proximity highlighting, and post-incident review observations use local rule-based heuristics and simulated responder notifications. This prototype requires **no paid API keys or external services** and has **no integration with real factory machinery or safety-critical control systems**.

---

## Key Capabilities

- **Voice-First Multilingual Reporting:** Uses the browser Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) with support for `en-US`, `en-IN`, `hi-IN` (Hindi), and `mr-IN` (Marathi), plus full text fallback and one-click sample voice phrase triggers.
- **Hands-Free `"Should I submit?"` Confirmation:** Supports vocal confirmation (`"Yes"` / `"Submit"` / `"हाँ"` / `"हो"` or `"No"` / `"Cancel"` / `"Edit"`) or manual inspection & field correction before submitting.
- **Local Rule-Based Incident Extraction:** Parses incident type, severity, location/machine, agency, hazards, affected zones, action taken, and assistance required locally without external AI APIs. Explicitly distinguishes **Reported (Unverified)** data from **Responder Verified** facts.
- **Interactive Simulated Factory Map:** Displays zones (`Zone A`–`Zone F`), equipment nodes (`M-12`, `CNC-04`, `OVN-02`, `T-07`, `BLR-01`, etc.), and emergency exits, highlighting reported vs. responder-verified affected areas and adjacent potentially affected zones.
- **Live Coordination & Deduplication:** Immediately updates the incident feed, map, timeline, and simulated responder dispatch notifications; detects matching active incidents to merge follow-up reports rather than creating duplicates.
- **Live Incident Timeline & Concerns Tracker:** Chronological log showing timestamp, reporter, original transcript, structured extraction, status transitions (`reported` → `acknowledged` → `responding` → `contained` → `closed`), and unresolved concerns.
- **Automated Post-Incident Review:** Closing an incident generates a structured review (summary, chronology, reported actions, acknowledgement times, outcome, and heuristic communication gap observations clearly labeled as generated observations).
- **Local Persistence & Demo Reset:** All incidents, timelines, and notifications persist in `localStorage` across refreshes, with a **Reset Demo Data** button in the top bar.

---

## Local Development

### Prerequisites
- Node.js 18+ (tested with Node 24)
- npm 9+

### Installation & Startup
```bash
npm install
npm run dev
```

Open `http://localhost:3000` (or the Vite URL printed in the terminal).

### Production Build & Preview
```bash
npm run build
npm run preview
```

---

## Docker Startup

Run the full production build served via Nginx on port `3000`:

```bash
docker compose up --build -d
```

Then visit `http://localhost:3000`.

To stop:
```bash
docker compose down
```

---

## Environment Variables

No `.env` file is required to build or run Factory Pulse. Optional display overrides are documented in `.env.example`.
