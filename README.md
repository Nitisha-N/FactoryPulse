# Factory Pulse 🚨

**Voice-First Emergency Reporting & Incident Coordination**

Factory Pulse is a voice-first Emergency Operations Center (EOC) dashboard prototype built for industrial and factory environments. It enables workers to report emergencies via voice or text, visualizes active incidents across factory zones, and helps responders coordinate actions from a centralized dashboard.

The goal is to make emergency reporting faster, simplify incident tracking, and give response teams a clear, real-time view of evolving situations.

---

## 📋 Table of Contents

- [Features](#-features)
- [How It Works](#-how-it-works)
- [Factory Zones](#-factory-zones)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [Demo Scenario](#-demo-scenario)
- [Disclaimer](#-disclaimer)
- [Vision](#-vision)

---

## 🚀 Features

- **Voice-First Emergency Reporting:** Hands-free emergency reporting using voice input, with a text input fallback.
- **Multilingual Input:** Supports voice reporting in **English**, **Hindi**, and **Marathi**.
- **Rule-Based Incident Interpretation:** Parses unstructured reports into structured incident metadata (location, severity, type) using a local parser.
- **Interactive Factory Floor Map:** Visualizes factory zones and equipment, highlighting primary reported locations alongside potentially affected adjacent zones.
- **End-to-End Incident Lifecycle:** Tracks incidents across five stages: `Reported` → `Acknowledged` → `Responding` → `Contained` → `Closed`.
- **Responder Coordination:** Allows responders to acknowledge alerts, log field actions, and switch between dashboard roles.
- **Live Incident Timeline:** Maintains a chronological audit trail of initial reports, status changes, and responder updates.
- **Safety Concern Tracking:** Flags and resolves critical safety hazards (e.g., gas leaks, electrical risks) during active incidents.
- **Containerized Deployment:** Ready to run locally or via Docker Compose with Nginx.

---

## 🏭 How It Works

1. **Report an Incident:** A worker submits an emergency report using voice (English, Hindi, or Marathi) or text.
2. **Interpret the Report:** The local rule-based parser extracts key details such as the zone, equipment, and nature of the emergency.
3. **Visualize Impact:** The factory floor map highlights the primary incident zone and flags nearby zones that may be affected.
4. **Acknowledge & Respond:** Responders acknowledge the incoming alert and log actions taken on the ground.
5. **Update Status:** The incident advances through lifecycle stages from `Reported` to `Closed`.
6. **Maintain Visibility:** All reports, status transitions, and safety concerns are logged on a live timeline.

---

## 🗺️ Factory Zones

The prototype simulates a six-zone industrial facility layout:

| Zone | Area Name | Primary Function |
| :--- | :--- | :--- |
| **Zone A** | Receiving | Raw material intake & storage |
| **Zone B** | Fabrication | Machining & structural processing |
| **Zone C** | Chemical / Solvent | Hazardous materials & chemical handling |
| **Zone D** | Assembly | Product assembly & integration |
| **Zone E** | Boiler / Power | Thermal generation & power distribution |
| **Zone F** | Control / Dock | Operations control & shipping dock |

---

## 🛠️ Tech Stack

- **Frontend:** React, TypeScript, Vite, CSS
- **Voice Recognition:** Web Speech API
- **Deployment & Infrastructure:** Docker, Docker Compose, Nginx

---

## ⚙️ Getting Started

### Prerequisites

- [Node.js](https://nodejs.org) (v18+ recommended) and `npm`
- [Docker Desktop](https://docker.com) *(optional, for containerized setup)*
- A Chromium-based browser (Chrome or Edge) for full Web Speech API support

### Option 1: Local Development

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd factory-pulse
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```

4. Open the local URL displayed in your terminal (typically `http://localhost:5173`).

### Option 2: Run with Docker

1. **Build and start the container:**
   ```bash
   docker compose up --build -d
   ```

2. **Access the application:**
   Open [http://localhost:3000](http://localhost:3000) in your browser.

3. **Stop the container:**
   ```bash
   docker compose down
   ```

---

## 🎙️ Demo Scenario

To test the end-to-end workflow, try simulating an emergency near **Boiler B-1 in Zone E**:

1. Submit a voice or text report (e.g., *"Fire and pressure spike near Boiler B-1 in Zone E"*).
2. Observe the parser extract the location and incident details onto the dashboard.
3. Verify that **Zone E** is highlighted as the primary incident zone, while adjacent areas (**Zones B and F**) are flagged as potentially affected.
4. Switch to a responder role, acknowledge the alert, and log a safety concern or field action.
5. Watch the live timeline update as the incident progresses toward containment and closure.

---

## ⚠️ Disclaimer

**Factory Pulse** is a hackathon prototype built to demonstrate voice-first incident reporting and simulated emergency coordination.

- It does **not** integrate with real industrial sensors, PLC/SCADA systems, fire suppression hardware, or emergency dispatch services.
- All incident telemetry, zone impact logic, and responder workflows are simulated for demonstration purposes.
- This software is not certified for industrial safety use and must not replace established workplace emergency procedures.

---

## 💡 Vision

To make critical workplace safety reporting faster, more accessible, and language-inclusive through voice-first interaction—empowering frontline workers to report hazards immediately while giving response teams a shared operational picture.

---

*Built for the **India Runs on Voice Hackathon** — Scaler × Wispr Flow.*
