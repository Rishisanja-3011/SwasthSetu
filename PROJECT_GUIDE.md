# SwasthSetu 2.0 Project Guide

SwasthSetu connects patients, doctors, and diagnostic laboratories around a single patient record. A patient can describe symptoms in their own language, confirm what will be shared with a doctor, and later receive a laboratory-verified report with its original PDF. The doctor gets a visit-specific workspace for reviewing symptoms, communicating across languages, and ordering tests. The laboratory gets a worklist for the tests patients have authorized it to process.

The platform is designed for outpatient clinics and diagnostic labs, particularly in rural and semi-urban Indian settings where patients and providers may use different languages, typing may be difficult, and results often travel on paper. This guide covers the product, its technical implementation, and the local demonstration. [Demo Operations Guide](DEMO_OPERATIONS_GUIDE.md) · [Product specification](materials/SwasthSetu_2_0_FINAL_Source_of_Truth.md)

## Why the project exists

| Problem in the care journey | What SwasthSetu provides | Why that functionality matters |
| --- | --- | --- |
| A patient may struggle to describe symptoms in the clinician's language or fill out a form. | Voice and text intake with the original statement, structured fields, and patient review. | The clinician gets information they can scan while keeping the patient's wording available for context. |
| The patient and doctor may need help understanding each other during the visit. | A bidirectional consultation translation tool with original text, translated text, and audio playback. | Both sides can follow the conversation and revisit individual turns while the visit is underway. |
| Orders and paper reports can become detached from the visit or patient. | A persistent patient ID, linked orders, consented lab requests, and a record of published reports. | Each participant can identify the request or result they are working on, and the patient can retrieve the report later. |
| Reading a PDF manually takes time, and automated extraction can misread digits, units, or table columns. | Extraction, validation, operator review, and a server-side publication check. | The operator can compare values with the source before they become part of the patient's published record. |
| A provider needs access for a particular job. | Server-enforced encounter access and laboratory access grants. | Patient information is exposed according to the visit or lab task, and access ends when the task closes. |

## Who uses it

| User | What they do |
| --- | --- |
| Patient | Signs in with a phone number and one-time password, confirms the provider and consent, reviews intake, checks queue status, approves lab requests, and opens their published reports and timeline. |
| Doctor | Shares the clinic QR, manages their patient queue, reviews intake, uses the translation bridge when needed, writes notes, places diagnostic orders, and confirms a summary before closing the consultation. The doctor makes clinical decisions. |
| Laboratory operator | Shares the lab QR, opens an authorized request, checks patient identity, uploads the original PDF, compares extracted observations against it, resolves review issues, and publishes the report. |
| Demo operator or maintainer | Sets up the applications, database, extraction dependencies, and optional AI services. Uses synthetic accounts, reports, and tests to exercise the workflow. This is an operational responsibility outside the three application roles. |

The public landing portal introduces the product and provides entry points for the three workspaces. [Landing app](landing/ui/src/LandingApp.jsx) · [Application roles](lab/server/src/models/User.js)

## Patient identity and provider QR codes

A patient profile has a platform identifier such as `PXDEMO001` in the synthetic dataset. The identifier ties together encounters, orders, grants, and reports. The account and patient profile are separate records so authentication and clinical workflow data have distinct responsibilities.

Patients who open the app directly can sign in and go to their home screen. A provider QR opens a patient-facing route that looks up the doctor or laboratory. If sign-in is needed, the app carries the provider context through authentication so the patient can pick up the visit afterward. A new patient completes registration following phone verification. A signed-in patient can review the provider details immediately. Access begins when the patient takes the relevant consent action. The QR itself identifies the provider.

The development OTP flow prints the code in the API terminal. Provider sign-in checks the provider code against the registered phone number and issues a signed session token. The current registration path creates self-registered laboratories with approved status. [Patient screens](patient/ui/src/routes/AppRoutes.jsx) · [Authentication routes](lab/server/src/routes/authRoutes.js) · [Provider lookup](lab/server/src/services/providerService.js)

## From check-in to consultation

### Confirm the doctor and choose the visit type

The patient scans the doctor's QR or enters the provider code, checks the displayed provider, chooses **New Consultation** or **Revisiting**, and grants visit access. The API creates an **encounter**, which is the record of that particular visit. The application permits one open encounter per patient and can restore it if the patient returns to the app. A new visit requires intake confirmation. A revisiting patient can provide an update or confirm that they are skipping intake. The encounter stays in `INTAKE_PENDING` until that step is complete. [Patient encounter and intake routes](lab/server/src/routes/patientRoutes.js) · [Encounter model](lab/server/src/models/Encounter.js)

### Capture and confirm patient intake

1. The patient chooses a language and speaks or types. The voice screen supports Azure Speech when configured, browser speech recognition where available, and an audio-upload path for server transcription. Typed input works when recording is inconvenient or unavailable.
2. The intake service keeps the original transcript or typed statement and prepares structured fields such as chief complaint, duration, symptoms, explicitly denied symptoms, history, medications, and allergies. It can use Gemini to structure the input. Deterministic fallback and review states give the patient a way to proceed when model output is unavailable or unusable.
3. The review screen shows the original statement, structured fields, and available confidence and source information. The patient can correct the draft or re-enter the statement. The workflow records when the patient confirms it and marks changed fields as patient-edited.
4. The server validates confirmation before releasing the encounter to the queue. Keeping absent or uncertain information visible helps the doctor distinguish the patient's account from the structured interpretation.

The patient and landing interfaces ship with English, Gujarati, Hindi, and Marathi translations. The consultation service accepts a broader set of language codes. Voice availability depends on the browser, microphone permissions, speech configuration, and the chosen language. [Intake screen](patient/ui/src/pages/SymptomIntakeScreen.jsx) · [Intake review](patient/ui/src/pages/IntakeReviewScreen.jsx) · [Intake service](lab/server/src/services/clinicalIntakeService.js) · [Transcription service](lab/server/src/services/transcriptionService.js)

### Review the queue and carry out the visit

The waiting room shows the patient's visit status. In the doctor workspace, the queue lists patients associated with that doctor and progresses through waiting, review, and consultation. The clinical cockpit combines today's intake, notes, orders, and consultation tools. Its intake card gives the doctor both the original statement and the structured version so they can ask follow-up questions and correct misunderstandings. In an open revisiting encounter, the past-records view brings forward that doctor's prior notes and summaries for the patient and the patient's published report results. Opening a report's original PDF through the doctor endpoint additionally requires an order belonging to that doctor and patient. [Doctor queue](doctor/ui/src/pages/DoctorQueueScreen.jsx) · [Clinical cockpit](doctor/ui/src/pages/ClinicalCockpitScreen.jsx) · [Doctor routes](lab/server/src/routes/doctorRoutes.js)

### Translate, document, and close

The doctor selects both languages and records one speaker at a time. Each recorded turn goes to the server for transcription and translation, then returns with the original text, translated text, and synthesized speech for playback. Either speaker can take a turn. Languages configured in the bridge are English, Gujarati, Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Bengali, and Punjabi. The connector requires its own Google consultation API key. It works in recorded turns within the cockpit.

The doctor can add notes and order a diagnostic test. An order carries the test type, doctor, patient, and encounter into the laboratory handoff. The patient receives an in-app order notification. At the end, the doctor prepares a draft summary from the available intake, consultation turns, and notes, reviews or edits it, and confirms it. The doctor endpoint requires a confirmed summary before closure. Closure ends access through that encounter. Text records remain available under the applicable access rules. [Consultation bridge UI](doctor/ui/src/components/MultilingualConsultationBridge.jsx) · [Translation service](lab/server/src/services/consultationTranslationService.js) · [Doctor routes](lab/server/src/routes/doctorRoutes.js)

## From laboratory consent to published report

### Authorize a laboratory request

The patient scans the laboratory's QR and confirms the facility and request. The app can present pending doctor orders and, where the workflow offers an independent request, lets the patient choose CBC, hemoglobin, or platelet count. The API reuses an active request if the same consent is submitted again and prevents a fulfilled order from being sent again. A patient can reapprove an eligible cancelled request. This keeps the lab worklist tied to actual patient requests.

The lab grant ties the patient and selected lab to an order or standalone test request. For an active grant the lab receives the patient's name, date of birth or age, gender, phone number, and the relevant request details. Those fields let the operator identify the patient and match the report to the authorized work. If the operator cancels an active request, the linked unpublished report is cancelled and the patient gets an in-app notification. [Patient grant routes](lab/server/src/routes/patientRoutes.js) · [Lab access checks](lab/server/src/middleware/labAccess.js) · [Lab routes](lab/server/src/routes/labRoutes.js)

### Upload and extract the PDF

The laboratory opens the request, verifies the identity details, and uploads the original PDF. The portal accepts PDFs up to 10 MiB. The server writes the file to a private storage directory and records its name, size, storage key, and SHA-256 checksum. Keeping the original gives reviewers and authorized recipients a source they can compare against the displayed values.

The Express API runs `extraction/bridge.py` as a Python subprocess and consumes its JSON output. For a text PDF, PyMuPDF reads the embedded text. For a scanned PDF, the Python pipeline has a rendering and optical character recognition (OCR) path that requires the OCR runtime and models. The Python pipeline can also process images when called directly. The lab upload workflow takes PDFs.

The pipeline cleans the document text, extracts patient details and lab rows, maps variations such as `Hb` and `HGB` to a canonical test name, and captures values, units, and reference intervals where present. Coverage checks determine whether the requested markers are present. Validation checks data quality, including usable units, intervals, and numeric values. Plausibility checks identify values that warrant a second look. The ordered-test bridge defines profiles for `CBC`, `HEMOGLOBIN`, and `PLATELET_COUNT`. The doctor UI also offers `HEMOGLOBIN_HPLC`, which has no corresponding profile in the bridge. CBC is the main documented end-to-end demo path. [File storage](lab/server/src/services/reportFiles.js) · [Python runner](lab/server/src/services/extractionRunner.js) · [Extraction bridge](extraction/bridge.py) · [OCR setup](doctor/docs/ocr_setup.md) · [Doctor order form](doctor/ui/src/components/DiagnosticOrderModal.jsx)

### Review, correct, or replace

| What the operator sees | What happens next and why |
| --- | --- |
| A complete report with plausible results | The operator compares the preview and extracted values with the original. The publication checks still apply. |
| A result outside its reference interval | The application can display `HIGH` or `LOW`. A supported, plausible result can still be published when the report passes the other checks. |
| A reviewable extraction or observation problem | The operator uses the review interface to verify or correct the observation against the PDF. The API revalidates the saved value and records the correction. |
| An incomplete or unreadable report, or a structural validation failure | The operator uses a complete, readable source. Replacing or removing an unpublished upload records a revision and preserves source history. |
| An identity mismatch | Publication is blocked. The operator checks the grant and selects the correct patient's source document. |
| A matched name with insufficient secondary identity evidence | The publish step requires explicit confirmation that the original was reviewed. |
| Another operator has already changed the draft | The revision check can reject a stale update. The operator reopens the current version before continuing. |

A **reference interval** is the range used to flag a reported result as high, low, or within range. A **plausibility check** asks whether the extracted value and unit may reflect a reading or data-entry issue. An out-of-range flag can therefore be meaningful even when the observation passes extraction validation. [Lab workflow and publication rules](lab/server/src/routes/labRoutes.js) · [Recovery tests](lab/server/test/labReportRecovery.test.js) · [Synthetic scenarios](DEMO_OPERATIONS_GUIDE.md#7-report-scenarios)

### Publish and deliver

The server checks the active grant, requested test, identity match, valid extraction, complete coverage, verified observations, and presence of the original file record. On success, a MongoDB transaction marks the report `PUBLISHED`, expires the grant, completes the diagnostic order when present, and records publication events. The patient can then see the report, open its details, download the original PDF, and find the event on their timeline. The publication notification points them to the result. [Publication route](lab/server/src/routes/labRoutes.js) · [Patient reports and notifications](lab/server/src/routes/patientRoutes.js)

## Patient report explanations and MediBot

Report detail shows verified values, units, reference ranges, and available flags. The report insights service builds explanations from those values. Report-specific chat works from the selected published report, so answers can point back to relevant observations. The API can use Groq or Gemini for eligible questions and returns preset or deterministic guidance for supported cases. Its scope is education about the report and its markers. Clinical interpretation and decisions belong to the clinician.

MediBot is the general patient assistant and has a separate FastAPI backend. The patient UI sends a question, locale, and chat context to its endpoint. Its configured AI providers answer general health, report terminology, and nutrition questions. The published-report chat and MediBot run through different services. A MediBot outage can affect general chat while the core visit and report workflows remain available. [Report insights service](lab/server/src/services/reportInsightsService.js) · [Patient report UI](patient/ui/src/pages/ReportDetailScreen.jsx) · [MediBot API](patient/backend/README.md)

## Technical architecture

```mermaid
flowchart LR
    Landing[Public landing] --> Patient[Patient app]
    Landing --> Doctor[Doctor cockpit]
    Landing --> Lab[Laboratory portal]
    Patient --> API[Express workflow API]
    Doctor --> API
    Lab --> API
    API --> DB[(MongoDB)]
    API --> Files[(Original PDF files)]
    API --> Python[Python extraction subprocess]
    Files --> Python
    API --> AI[Speech and language providers]
    Patient --> Bot[MediBot FastAPI]
    Bot --> AI
```

| Component | Location | Local default | Responsibility |
| --- | --- | --- | --- |
| Public landing | `landing/ui` | `5174` | Product introduction, language selection, and workspace links. |
| Patient app | `patient/ui` | `5176` | Mobile-oriented sign-in, QR scan, consent, intake, waiting room, reports, timeline, notifications, and assistant. |
| Doctor cockpit | `doctor/ui` | `5175` | Provider login and QR standee, queue, current consultation, returning-patient history, notes, summary, and orders. |
| Laboratory portal | `lab/ui` | `3000` | Lab login and QR, patient worklist, upload, extraction review, publication, and report recovery. |
| Core workflow API | `lab/server` | `5000` | Express endpoints, role and resource checks, workflow transitions, MongoDB writes, and service integrations. |
| Extraction engine | `extraction` | Subprocess | Python text extraction or OCR, parsing, coverage, validation, and plausibility. |
| MediBot API | `patient/backend` | `8000` | Separate Python FastAPI assistant service. |

The four web interfaces use React and Vite. The workflow API uses Express and Mongoose. Its route families are `/api/auth`, `/api/providers`, `/api/patient`, `/api/doctor`, and `/api/lab`. `/api/health` is the core API health endpoint. MongoDB holds the workflow records and report-file metadata. The original PDF bytes live on the server filesystem under `REPORT_STORAGE_ROOT` or its configured default. [Server entry point](lab/server/src/server.js) · [Database guide](lab/server/DATABASE.md) · [File storage](lab/server/src/services/reportFiles.js)

## Data model and access boundaries

| Record group | Purpose |
| --- | --- |
| `User`, `Patient`, `Doctor`, `Laboratory` | Account roles and workflow profiles, including patient identifiers and provider codes. |
| `AuthChallenge`, `PendingProviderVisit` | Short-lived login or registration verification and provider context across sign-in. |
| `Encounter`, `SymptomIntake` | A visit between a patient and doctor, its queue state, the symptom record, and patient confirmation. |
| `ConsultationNote`, `ConsultationTurn`, `ConsultationSummary` | Doctor-authored notes, recorded-turn text and translation metadata, and the doctor-reviewed visit summary. |
| `DiagnosticOrder`, `LabAccessGrant` | The ordered test and the lab's authorization to process an identified request. An independent request can have a grant without an order. |
| `DiagnosticReport`, `LabObservation`, `ReportFile`, `ReportRevision` | Report lifecycle, individual values and validation status, original-file metadata, and upload recovery history. |
| `Notification`, `AuditEvent`, `AIArtifact` | Patient and workflow events, an audit trail for significant actions and denials, and a model for AI output provenance. |

**Bounded access** means the server checks the actor, requested record, and applicable encounter or grant state. A signed-in patient can retrieve published reports for their own profile. A doctor uses an open encounter assigned to their profile, with history governed by the visit type. The lab's patient identity and active-report actions require an owned active grant. Publication ends that active access. Expiry here is a workflow state separate from the sign-in token's expiry.

Voice intake uploads and consultation turn audio are processed in memory in the core API. The retained records include transcripts, translations, structured fields, and provenance. Closing the visit marks the associated audio as deleted in the workflow. External speech and AI services participate when configured, so their processing and retention terms are a separate deployment consideration. [Models](lab/server/src/models) · [Token implementation](lab/server/src/security/tokens.js) · [Doctor access routes](lab/server/src/routes/doctorRoutes.js) · [Lab access middleware](lab/server/src/middleware/labAccess.js)

| Workflow state | What it tells an operator or developer |
| --- | --- |
| Encounter `OPEN` or `CLOSED` | Whether visit access is still active. While open, the queue status tracks intake, waiting, doctor review, and the consultation itself. |
| Order `ORDERED` or `COMPLETED` | Whether the order is waiting for a published result or already has one. |
| Grant `ACTIVE`, `EXPIRED`, or `CANCELLED` | Whether the lab can work the request, publication has ended its access, or the request was stopped before publication. |
| Report `PROCESSING`, `NEEDS_REVIEW`, `PUBLISHED`, or `CANCELLED` | Whether an upload is in the review workflow, has blocking issues, is visible as a finished result, or belongs to a cancelled request. The current upload handler can return `PROCESSING` after extraction has finished and the report is awaiting publication. |

## Run and demonstrate the project

1. Use Node.js and npm compatible with the workspace packages, Python with the repository's extraction dependencies, and MongoDB Atlas or a local replica set because laboratory writes use transactions. Install dependencies in `lab/server` and each UI directory, and install the root `requirements.txt` for Python extraction.
2. Configure `lab/server/.env` with `MONGO_URI`, `SWASTHSETU_TOKEN_SECRET`, and `PYTHON_EXECUTABLE` if Python is outside the default path. `EXTRACTION_TIMEOUT_MS` and `REPORT_STORAGE_ROOT` control extraction time and original-file storage. For Gemini-backed intake, use `GEMINI_API_KEY` and optionally `GEMINI_MODEL`. For Azure Speech, set `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`. The consultation bridge uses `GOOGLE_CONSULTATION_API_KEY` and optionally `GOOGLE_CONSULTATION_MODEL`.
3. Start `npm run dev` in `lab/server` and in each UI directory in its own terminal. Check the core API at `http://localhost:5000/api/health` and open the public landing portal at `http://localhost:5174`. For MediBot, install `patient/backend/requirements.txt`, configure its own `GROQ_API_KEY` or `GEMINI_API_KEY`, and run `uvicorn app.main:app --port 8000` from `patient/backend`. Its UI endpoint can be overridden with `VITE_MEDIBOT_API_URL`.
4. Follow the demo runbook for synthetic sign-in and seeding. The tracked PDF fixtures and corrected companions are in `lab/ui/public/demo-reports`. For a phone-based demo, configure the patient URL used in the QR so the phone can reach it, and use a browser context that permits camera and microphone access.
5. Show a patient checking in, confirming intake, and entering the doctor's queue. Have the doctor review intake, order a CBC, and close the encounter after confirming its summary. Then have the patient approve the lab request, the operator upload and publish a synthetic PDF, and the patient open the results and original file. The incomplete and review-required fixture cases show how the publication check handles extraction problems.

The local workflow has Node built-in tests in `lab/server/test`, patient encounter-state tests in `patient/ui/test`, and Python extraction tests in `extraction/tests`. From `lab/server`, `npm test` runs the Node suite. The database-backed recovery test requires `TEST_MONGO_URI` pointing to a local replica set, and the demo smoke script uses the configured demo database. From the repository root, `python -m pytest extraction/tests` runs the extraction suite in a prepared Python environment. Each UI supports `npm run build`. [Demo runbook and smoke-test commands](DEMO_OPERATIONS_GUIDE.md) · [Synthetic report catalog](lab/ui/public/demo-reports/catalog.json) · [Python dependencies](requirements.txt)

### Common demo failures

| Symptom | Where to look |
| --- | --- |
| The QR opens an unreachable page on a phone. | Check the `VITE_PATIENT_APP_URL` used to build the provider workspace and verify that the phone can reach it. |
| The patient cannot finish voice intake. | Check browser permissions and the configured recognition path. Use typed intake if recording is unavailable. |
| The doctor cannot open the new patient's cockpit. | Check whether the patient confirmed intake and was released to the queue. |
| The lab upload shows `EXTRACTION_RUNTIME_UNAVAILABLE`. | Check `PYTHON_EXECUTABLE` and install extraction dependencies into that interpreter. Scanned PDFs also need OCR models. |
| The report cannot be published. | Check the displayed review reason, requested test, identity match, and coverage. Compare reviewable values with the original PDF or replace the source when the issue is structural. |

## Scope of the current implementation

SwasthSetu supports outpatient documentation, communication, diagnostic requests, and result delivery. The finished report depends on a laboratory operator, and the consultation record depends on the patient and clinician confirming the information they supply. The product specification describes a broader intended workflow. The repository's local configuration uses terminal OTP delivery and local PDF storage, and the live lab workflow is centered on PDF reports and the extraction profiles listed above. The Python repository also contains a standalone extraction UI and clinical interpretation modules with their own tests. The Express publication route uses the Python extraction bridge and its own verification checks as the live publication path. [Product specification](materials/SwasthSetu_2_0_FINAL_Source_of_Truth.md) · [Standalone extraction UI](extraction/app.py) · [Clinical pipeline](doctor/clinical_pipeline.py) · [Live publication route](lab/server/src/routes/labRoutes.js)
