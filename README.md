# SwasthSetu (स्वास्थ्यસેતુ) 2.0
### Voice-First Multilingual Clinical Intake, Consultation Bridge & Unified Diagnostics Platform

[![Node.js](https://img.shields.io/badge/Node.js-v18%2B-green.svg)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-v18%20%2F%20v19-blue.svg)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-v5%20%2F%20v8-646CFF.svg)](https://vitejs.dev/)
[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.100%2B-009688.svg)](https://fastapi.tiangolo.com/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20%2F%20v6%2B-47A248.svg)](https://www.mongodb.com/)
[![Google Gemini](https://img.shields.io/badge/AI-Google%20Gemini-8E75B2.svg)](https://ai.google.dev/)
[![License](https://img.shields.io/badge/License-MIT%20%2F%20Academic-orange.svg)](#)

---

## 🌟 Executive Summary & Vision

In rural and semi-urban clinics across India, millions of patients struggle to communicate their health symptoms in English or formal medical terms. Many speak regional languages such as Gujarati, Hindi, or Marathi, and find navigating text-heavy portals or paper forms intimidating. Meanwhile, patients carry loose paper diagnostic reports between fragmented clinics and labs, risking lost records, duplicate tests, and miscommunication.

**SwasthSetu** ("Bridge to Health") solves this fundamental healthcare divide with a **voice-first, multilingual, patient-centered architecture**:

1. **Voice-First Intake in Regional Indian Languages:** Patients speak naturally in their native tongue. AI transcribes their words verbatim and extracts structured clinical chief complaints, durations, and symptoms. Crucially, the system reads this summary back to the patient for spoken confirmation before sending it to the doctor.
2. **Live Multilingual Consultation Bridge:** During real-time doctor-patient consultations, doctors speaking English or Hindi can converse seamlessly with patients speaking regional languages (e.g., Gujarati) via real-time bidirectional multimodal translation.
3. **Automated CBC Diagnostic Report Extraction:** Diagnostic labs upload standard CBC PDF reports. A computer-vision and rule-based parser extracts and bounds-checks values, allowing technicians to review and publish digital records directly into the patient's unified record.
4. **Bounded Privacy & Zero-Trust Access:** A patient owns their record via a single platform ID (`PX123456`). Doctors and labs gain temporary, task-scoped access that automatically revokes when the consultation ends or the report is published. Raw audio is purged upon encounter closure.

> **Clinical Non-Diagnostic Guardrail:** SwasthSetu is a documentation and communication bridge. It never diagnoses, never prescribes medications, and never silently converts patient uncertainty into medical claims. Clinical judgment remains 100% in the hands of licensed healthcare providers.

---

## 🏗️ System Architecture

SwasthSetu is designed as a unified monorepo coordinating four modular frontends and two specialized backend engines:

```mermaid
flowchart TD
    subgraph Clients["Frontend Interfaces (React + Vite)"]
        Landing["Landing Portal\n:5174"]
        PatientUI["Patient App\n:5176\n(Voice Intake & Records)"]
        DoctorUI["Doctor Cockpit\n:5175\n(Queue & Live Bridge)"]
        LabUI["Laboratory Portal\n:3000\n(CBC Upload & Review)"]
    end

    subgraph CoreBackend["Application Server (Node.js / Express :5000)"]
        Auth["Auth & Session\n(JWT & Mobile OTP)"]
        EncounterMgr["Encounter & Grant Engine\n(Task-Scoped Access)"]
        IntakeService["Multilingual Intake Pipeline\n(Gemini 2.0 Flash)"]
        ConsultService["Consultation Bridge Engine\n(Gemini Flash-Lite + TTS)"]
        ReportService["Diagnostic Report Manager"]
    end

    subgraph PythonServices["Specialized Microservices (Python 3.10+)"]
        MediBot["Patient MediBot API\n(FastAPI :8000)"]
        Extraction["CBC PDF Parser\n(PyMuPDF & Rules Engine)"]
    end

    subgraph DataStore["Persistence & AI Services"]
        MongoDB[("MongoDB Atlas\nEncounters, Reports, Users")]
        GeminiAPI["Google Gemini AI Studio API"]
        TTS["Google TTS Audio Synthesis"]
    end

    %% Client to Backend
    Landing --> PatientUI & DoctorUI & LabUI
    PatientUI -->|HTTP / REST| CoreBackend
    PatientUI -->|Chat / Guidance| MediBot
    DoctorUI -->|HTTP / Live Audio| CoreBackend
    LabUI -->|PDF Upload / Review| CoreBackend

    %% Backend to Internal
    CoreBackend --> Extraction
    CoreBackend --> MongoDB
    CoreBackend --> GeminiAPI
    CoreBackend --> TTS
    MediBot --> GeminiAPI
```

---

## 📦 Application Directory & Port Matrix

| Application / Module | Directory | Canonical Port / URL | Primary Purpose |
|---|---|:---:|---|
| **Core API Server** | `lab/server` | `http://localhost:5000` | Unified REST API, MongoDB connection, JWT auth, Gemini AI pipelines |
| **Landing Portal** | `landing/ui` | `http://localhost:5174` | Public entry point and workspace selector for Patients, Doctors, and Labs |
| **Patient Application** | `patient/ui` | `http://localhost:5176` | Mobile-first voice/text intake, OTP login, consent approval, report viewer |
| **Doctor Cockpit** | `doctor/ui` | `http://localhost:5175` | Waiting queue, dual symptom intake cards, live translation bridge, past records |
| **Laboratory Portal** | `lab/ui` | `http://localhost:3000` | CBC blood report PDF upload, automated extraction review, report publishing |
| **Patient MediBot** | `patient/backend` | `http://localhost:8000` | Python FastAPI chatbot assisting patients with common health navigation |
| **Extraction Engine** | `extraction` | CLI / Subprocess | Python PyMuPDF script for tabular CBC value parsing and reference validation |

---

## ✨ Core Features & Workflows

### 1. Voice-First Multilingual Patient Intake
- **Zero Typing Required:** Patients scan a clinic QR code, authenticate via mobile OTP, and speak their symptoms in their regional language (Gujarati, Hindi, Marathi, etc.).
- **Dual Representation:** Stores both the patient's verbatim statement and an AI-normalized English clinical summary (Chief Complaint, Duration, Symptoms, Allergies, Negative Symptoms).
- **Patient Verification Loop:** The system reads the extracted intake back to the patient via audio synthesis. The patient can approve or re-record before it ever touches the clinical queue.
- **Full Clinical Provenance:** Tracks transcription confidence, language match, pipeline version, and fallback modes with audit trails.

### 2. Live Multilingual Consultation Bridge
- **Real-Time Translation:** Doctors speaking English or Hindi converse with patients speaking their native tongue.
- **Audio-in / Audio-out:** Gemini Flash analyzes incoming audio chunks, generates transcripts, translates meaning into the recipient's language, and synthesizes audio responses using Google TTS.
- **Unified Doctor Summary:** At consultation completion, conversation history is preserved in the doctor's preferred language, merged with patient intake and doctor clinical notes.

### 3. Automated CBC Blood Report Pipeline
- **Smart PDF Extraction:** Labs upload raw CBC hematology PDF reports. The extraction engine parses 14+ blood parameters (WBC, RBC, Hemoglobin, Platelets, MCV, etc.).
- **Interactive Correction Grid:** Lab technicians visually verify parsed values against the original PDF with color-coded plausibility flags before signing off.
- **Instant Patient Record Sync:** Once published, the report instantly connects to the patient's unified record (`PX123456`) and becomes visible to authorized doctors.

### 4. Segmented Doctor Clinical Cockpit
- **Compacted Present vs. Past:** Segmented tabbed interface separating "Today's Consultation (Present)" from "Past Medical Records (Past)".
- **Doctor-Scoped Access:** Doctors view prior records and notes created by themselves for returning patients, maintaining data boundaries.
- **Intake-Aware Layout:** For returning patients who skip intake, the UI adapts cleanly without rendering empty placeholder cards.

### 5. Bounded Privacy & Ephemeral Access
- **No Indefinite Access:** Doctor consultation tokens expire when the encounter is completed.
- **Minimum Necessary Exposure:** Diagnostic labs only see the 4 demographic fields required for specimen labeling.
- **Zero Audio Footprint:** Raw patient intake audio recordings are strictly purged upon encounter closure, retaining only text transcripts.

---

## 🗂️ Codebase Navigation Guide

```
SwasthySetu/
├── doctor/
│   └── ui/                     # Doctor web cockpit (React 19, Vite, Lucide)
│       └── src/
│           ├── components/     # DualSymptomIntakeCard, ConsultationModal, DoctorSidebar
│           └── pages/          # ClinicalCockpitScreen (Present vs Past tabs), QueueScreen
├── lab/
│   ├── server/                 # CORE APPLICATION BACKEND (Node.js/Express)
│   │   ├── src/
│   │   │   ├── config/         # MongoDB connection & environment settings
│   │   │   ├── models/         # User, PatientEncounter, DiagnosticReport, Observation
│   │   │   ├── routes/         # authRoutes, doctorRoutes, patientRoutes, labRoutes
│   │   │   └── services/       # consultationTranslationService, patientIntakeService
│   │   └── test/               # Comprehensive Mocha/Chai integration test suite
│   └── ui/                     # Lab Technician Dashboard (React 18, Vite)
├── patient/
│   ├── backend/                # MediBot Python Assistant (FastAPI, uvicorn)
│   └── ui/                     # Patient Mobile-First PWA (React 19, Vite)
│       └── src/
│           ├── components/     # VoiceRecorder, LanguageSelector, ReportCard
│           └── pages/          # IntakeScreen, WelcomeScreen, PatientDashboard
├── landing/
│   └── ui/                     # Public Marketing & Workspace Router (React, Vite)
├── extraction/                 # Python CBC Extraction Pipeline
│   ├── parser.py               # Tabular CBC bounding box text parsing
│   ├── validator.py            # Biological plausibility & reference interval checks
│   └── scripts/                # Extraction worker scripts executed by lab/server
├── materials/                  # Product Specification & Source of Truth
│   └── SwasthSetu_2_0_FINAL_Source_of_Truth.md
└── demo/                       # Synthetic data generator for demonstrations
```

---

## 🚀 Getting Started & Setup Guide

### Prerequisites
- **Node.js:** v18.0.0 or higher (`node -v`)
- **npm:** v9.0.0 or higher (`npm -v`)
- **Python:** 3.10+ with `pip` (`python --version`)
- **MongoDB:** MongoDB Atlas connection string or local MongoDB instance (`mongod`)

---

### Step 1: Clone and Install Dependencies

```bash
# Clone the repository
git clone https://github.com/your-username/SwasthySetu.git
cd SwasthySetu

# 1. Install Node Application Server dependencies
cd lab/server
npm install

# 2. Install Frontends
cd ../../patient/ui && npm install
cd ../../doctor/ui && npm install
cd ../../lab/ui && npm install
cd ../../landing/ui && npm install

# 3. Install Python MediBot dependencies
cd ../../patient/backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# Linux/macOS:
# source .venv/bin/activate
pip install -r requirements.txt

# 4. Install Root Python extraction dependencies
cd ../..
pip install -r requirements.txt
```

---

### Step 2: Configure Environment Variables

#### Core Backend Server (`lab/server/.env`)
Create `lab/server/.env` based on the configuration below:

```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/swasthsetu?retryWrites=true&w=majority
SWASTHSETU_TOKEN_SECRET=your_super_secret_jwt_key_at_least_32_characters

# Python Executable for Extraction
PYTHON_EXECUTABLE=python
EXTRACTION_TIMEOUT_MS=180000

# Google AI Studio API Keys (Keep Separate for Quota Isolation)
# Key 1: Patient Intake Extraction (Text & Speech normalization)
GEMINI_API_KEY=your_gemini_api_key_for_intake
GEMINI_MODEL=gemini-2.0-flash

# Key 2: Live Doctor-Patient Consultation Translation Bridge
GOOGLE_CONSULTATION_API_KEY=your_gemini_api_key_for_consultation
GOOGLE_CONSULTATION_MODEL=gemini-flash-lite-latest
```

#### Patient MediBot Backend (`patient/backend/.env`)
```env
PORT=8000
GEMINI_API_KEY=your_gemini_api_key_for_medibot
GEMINI_MODEL=gemini-2.0-flash
```

---

### Step 3: Seed Synthetic Demonstration Data

To populate accounts (Patients, Doctors, Labs) without creating real clinical records:

```bash
cd lab/server
# Reset any previous demonstration state cleanly
npm run demo:reset

# Seed synthetic verified test accounts and QR grants
npm run demo:seed -- --confirm-demo
```

---

### Step 4: Running the Platform

Open separate terminal tabs or use a process manager:

```bash
# Terminal 1: Core API Server (Port 5000)
cd lab/server
npm run dev

# Terminal 2: Patient UI (Port 5176)
cd patient/ui
npm run dev

# Terminal 3: Doctor Cockpit (Port 5175)
cd doctor/ui
npm run dev

# Terminal 4: Laboratory Portal (Port 3000)
cd lab/ui
npm run dev

# Terminal 5: Landing Portal (Port 5174)
cd landing/ui
npm run dev

# Terminal 6 (Optional): MediBot FastAPI (Port 8000)
cd patient/backend
.venv\Scripts\activate
uvicorn app.main:app --port 8000 --reload
```

---

## 🧪 Testing & Verification

Run the comprehensive integration test suite for the server:

```bash
cd lab/server
npm test
```
*Executes all unit, intake pipeline, consultation translation bridge, and authentication tests.*

To build frontends for production validation:
```bash
cd doctor/ui && npm run build
cd ../../patient/ui && npm run build
cd ../../lab/ui && npm run build
cd ../../landing/ui && npm run build
```

---

## 🔒 Security, Safety & Privacy Commitments

1. **Synthetic Data Policy:** All sample records, doctor names, and patient IDs in demonstrations are entirely synthetic.
2. **Key Isolation:** The system deliberately isolates the Patient Intake API key from the Consultation Bridge API key to prevent rate limit collisions and guarantee clinical consultation continuity.
3. **Audit Trails & Provenance:** Every AI-generated clinical field retains a full provenance record detailing the model version, detected language, and input modality.
4. **Ephemerality:** Consultation audio buffers are processed in memory or ephemeral scratch spaces and removed immediately after speech synthesis.

---

## 🤝 Contributing & License

Contributions, bug reports, and suggestions are welcome! Please open an issue or pull request.

This project is licensed under the **MIT License**.

