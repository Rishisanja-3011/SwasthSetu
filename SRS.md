# Software Requirements Specification

## SwasthSetu 2.0

| Document control | Value |
| --- | --- |
| Document version | 1.0 |
| Prepared | 4 December 2026 |
| Status | Draft for stakeholder review |
| Baseline | SwasthSetu 2.0 repository and product workflow specification |
| Intended readers | Project reviewers, product owners, developers, testers, and deployment operators |

## Table of contents

1. [Introduction](#1-introduction)
2. [Overall description](#2-overall-description)
3. [External interface requirements](#3-external-interface-requirements)
4. [Functional requirements](#4-functional-requirements)
5. [Use cases](#5-use-cases)
6. [Business rules and state transitions](#6-business-rules-and-state-transitions)
7. [Data requirements and ER diagrams](#7-data-requirements-and-er-diagrams)
8. [Non-functional requirements](#8-non-functional-requirements)
9. [Verification and traceability](#9-verification-and-traceability)
10. [Open decisions, risks, and boundaries](#10-open-decisions-risks-and-boundaries)
11. [Glossary and references](#11-glossary-and-references)

## 1. Introduction

### 1.1 Purpose and audience

This specification defines the behavior, interfaces, data, quality requirements, and acceptance conditions for SwasthSetu 2.0. Product reviewers can use it to approve scope and resolve policy questions. Engineers and testers can use the requirement IDs and verification matrix to implement and validate the workflows.

### 1.2 Product scope

SwasthSetu coordinates outpatient visits and diagnostic reporting, with an emphasis on multilingual use in rural and semi-urban Indian settings. It gives patients a persistent platform identity, lets patients approve access for a visit or a lab request, and connects confirmed symptom intake, doctor orders, laboratory-verified results, and the original report PDF. Speech, translation, and report explanations support communication and review. Doctors make clinical decisions, and laboratory operators verify results before publishing them.

The baseline includes the public landing portal, patient web app, doctor cockpit, laboratory portal, core API, Python report extraction service, and separately deployed MediBot assistant. The main end-to-end acceptance path uses a digital CBC report. Hemoglobin and platelet count have extraction profiles and need their own fixture-based acceptance checks for a supported deployment.

### 1.3 Requirement conventions

`Shall` denotes verifiable required behavior. `Core` describes the repository baseline. `Conditional` describes required behavior when a named capability is enabled or a condition is met. `Release gate` denotes a proposed requirement for operation with real patient data. Release gates require stakeholder approval and evidence before such use. `P0` denotes an essential workflow, safety, security, or integrity requirement. `P1` denotes a supporting feature or quality target. Status is based on source inspection and the verification evidence recorded in Section 9.

## 2. Overall description

### 2.1 Users and responsibilities

| Actor | Goals and responsibilities |
| --- | --- |
| Patient | Verify their phone, register if new, identify the provider, give consent, confirm symptom intake, view visit status, authorize lab requests, and retrieve their published results. |
| Doctor | Share a provider QR code, manage their queue, review confirmed intake and permitted history, conduct and document the consultation, and order tests. |
| Laboratory operator | Work on patient-authorized requests for their laboratory, verify patient identity, upload the original PDF, review extraction, and publish or cancel the request. |
| Deployment/demo operator | Configure services and environments, initialize MongoDB, maintain private storage, and verify deployment with synthetic cases. This responsibility exists outside the application role model. |
| External speech and language service | Process authorized requests for transcription, translation, text-to-speech, or generated explanations when configured. |

### 2.2 System context

```mermaid
flowchart LR
    Visitor[Public visitor] --> Landing[Landing portal]
    Patient[Patient] --> PatientUI[Patient web app]
    Doctor[Doctor] --> DoctorUI[Doctor cockpit]
    Lab[Laboratory operator] --> LabUI[Lab portal]
    Landing --> PatientUI
    Landing --> DoctorUI
    Landing --> LabUI
    DoctorUI -->|Provider QR| PatientUI
    LabUI -->|Provider QR| PatientUI
    PatientUI --> API[Core Express API]
    DoctorUI --> API
    LabUI --> API
    API --> DB[(MongoDB)]
    API --> Files[(Private PDF storage)]
    API --> Extract[Python extraction subprocess]
    Files --> Extract
    PatientUI --> Bot[MediBot FastAPI]
    PatientUI -->|Azure client speech when configured| Providers[Speech and language services]
    API --> Providers
    Bot --> Providers
```

### 2.3 Operating environment and dependencies

| Component | Development default | Dependency or constraint |
| --- | --- | --- |
| Landing portal | `landing/ui`, port `5174` | React, Vite, configured links to role workspaces. |
| Patient web app | `patient/ui`, port `5176` | React and Vite. QR scanning and recording depend on supported browser APIs, permissions, and a secure browser context. |
| Doctor cockpit | `doctor/ui`, port `5175` | React and Vite. The consultation bridge additionally needs a microphone and configured speech/language provider. |
| Laboratory portal | `lab/ui`, port `3000` | React and Vite. Requires a PDF file and access to the core API. |
| Core workflow API | `lab/server`, port `5000` | Node.js, Express, Mongoose, persistent report storage, and a transaction-capable MongoDB deployment such as a replica set or Atlas. |
| Report extraction | `extraction/bridge.py`, subprocess | Python dependencies from the root `requirements.txt`. Text PDFs use PyMuPDF. Scanned PDFs require a configured OCR runtime and models. |
| MediBot | `patient/backend`, port `8000` | Python and FastAPI. A configured language model provider is required for generated replies. |

The browser must be able to reach the deployed patient URL encoded in provider QR codes. Service URLs, credentials, report storage, and extraction runtime settings are deployment inputs. Development authentication delivers OTPs to the API terminal. The local baseline assumes synthetic data and an operator-controlled environment. Production policies and operating targets are tracked in Section 10.

## 3. External interface requirements

### 3.1 User interfaces

| Interface | Required screens and controls |
| --- | --- |
| Public landing | Product overview, language selector, and links to the patient, doctor, and laboratory workspaces. |
| Patient identity and consent | Phone and OTP fields, registration, provider scan or code entry, provider confirmation, visit type, doctor consent, lab order/request selection, and lab consent. |
| Patient clinical workflow | Home, voice or text intake, source and structured intake review, waiting room, report list and detail, original PDF download, timeline, notifications, report chat, and MediBot. |
| Doctor | Registration/login, QR display, queue, current intake and permitted history, notes, diagnostic order form, translation turns, summary preparation and confirmation, and encounter closure. |
| Laboratory | Registration/login, QR display, request worklist, patient and request identification, PDF upload, original source and observation review, correction, replacement/removal, cancellation, and publication. |

### 3.2 Core API contracts

The browser clients exchange JSON over HTTP with the core API. Protected calls carry a signed bearer token. Audio calls use multipart where defined by the routes, and original-report responses stream PDF bytes through authorized endpoints. Lab upload requests carry the PDF in `file_base64` with `file_name` and `file_mime_type`. The route files in Section 11 specify payload validation, error codes, and supplementary endpoints.

| Interface | Representative operations | Primary inputs and outputs |
| --- | --- | --- |
| Core health | `GET /api/health` | Returns the API health response for operational checks. |
| Authentication | `POST` under `/api/auth` to `/patient/request-otp`, `/patient/verify-otp`, `/patient/register`, `/doctor/register`, `/laboratory/register`, or `/provider/login` | Phone, optional provider code, challenge and OTP, registration profile, or provider credentials. Returns challenge, registration token, or session and profile context as applicable. |
| Provider resolution | `GET /api/providers/resolve/:providerCode` | Resolves a provider code to public provider metadata. |
| Patient encounters and intake | `POST /api/patient/encounters`, `GET /api/patient/active-encounter`, `POST /api/patient/encounters/:encounterId/intake/confirm` | Provider, visit type, confirmed intake, or encounter ID. Returns owned encounter or intake state. Adjacent endpoints process text and voice, skip eligible intake, and close the encounter. |
| Patient diagnostic records | `POST /api/patient/lab-grants`, `GET /api/patient/reports/:reportId`, `GET /api/patient/reports/:reportId/original`, `POST /api/patient/reports/:reportId/chat` | Lab and order/test selection, report ID, or question. Returns grant details, owned published observations, authorized PDF, or report-grounded reply. |
| Patient events | `GET /api/patient/timeline`, `GET /api/patient/notifications`, `POST /api/patient/notifications/:notificationId/read` | Returns the requesting patient's timeline and notifications. Read operations update that patient's notification state. |
| Doctor visits | `GET /api/doctor/queue/:doctorId`, `GET /api/doctor/encounter/:encounterId/cockpit`, `POST /api/doctor/encounter/:encounterId/order-diagnostic` | Doctor or encounter ID, and selected test when ordering. Returns owned queue or cockpit records, or created order. Review, start, notes, translation, summary, original-report, and end operations use encounter-scoped paths. |
| Lab requests and reports | `GET /api/lab/dashboard/:labId`, `GET /api/lab/grant/:grantId/patient-identity`, `POST /api/lab/upload-report`, `PUT /api/lab/observation/:observationId`, `POST /api/lab/report/:reportId/publish` | Lab/grant/report identifiers, original PDF data, corrections, and sign-off data as applicable. Returns the lab worklist, consented identity, report review status, or publication outcome. Recovery includes replace, remove, and cancel operations. |
| MediBot | `GET /api/v1/health`, `POST /api/v1/chat` on the MediBot service | Trimmed question of 1–1,000 characters, optional message history, and locale `en`, `hi`, `gu`, or `mr`. Returns an assistant response or structured failure. |

### 3.3 Processing and hardware interfaces

The API shall invoke the configured Python executable with the saved original PDF and requested test context. The bridge returns JSON describing extracted patient context, observations, extraction coverage, and review outcomes. The workflow API shall apply server-side publication checks to that result. The browser may use a camera for provider QR scanning, a microphone for intake or consultation turns, and audio playback for translated speech. Manual provider code entry and typed intake are required fallback paths.

## 4. Functional requirements

### 4.1 Identity, provider discovery, and consent

| ID | Priority / scope | Requirement |
| --- | --- | --- |
| FR-01 | P0 Core | The system shall authenticate a patient through a phone-based, short-lived, single-use OTP challenge and issue a signed session after successful verification and any required registration. Invalid, consumed, or expired challenges shall be rejected. |
| FR-02 | P0 Core | The system shall reuse the existing patient profile for a verified registered phone. For a new patient it shall collect name, date of birth or age, and gender after OTP verification, and assign a unique platform Patient ID. |
| FR-03 | P0 Core | The system shall resolve provider identifiers from a QR code or manual code. It shall show public provider details, preserve valid provider context through sign-in or registration, and allow a retry after an invalid code. |
| FR-04 | P0 Core | The system shall support doctor and laboratory registration and provider sign-in. A provider login shall match the provider code, registered phone, and account role before issuing a session. The current baseline assigns approved status at laboratory self-registration. |
| FR-05 | P0 Core | The system shall record the patient's decision to begin access for the selected doctor or laboratory workflow. Resolving a provider or declining consent shall leave protected data and workflow access unchanged. |
| FR-06 | P1 Core | The system shall provide public role-workspace entry points and a provider QR that directs patients to the configured patient app with the intended provider identifier. |

### 4.2 Patient encounters and intake

| ID | Priority / scope | Requirement |
| --- | --- | --- |
| FR-07 | P0 Core | The system shall create an encounter for the consenting patient and selected doctor with visit type `NEW` or `REVISITING`. It shall enforce at most one `OPEN` encounter per patient and let the patient restore the current encounter. |
| FR-08 | P0 Core | The system shall accept typed symptom intake and offer voice intake on compatible configurations. It shall offer text entry if microphone access or transcription is unavailable. |
| FR-09 | P0 Core | The system shall retain the original statement and prepare a structured review draft. Supported information includes complaint, duration, symptoms, denied symptoms, history, medication, and allergies. Missing and uncertain fields shall remain distinguishable from reported facts. |
| FR-10 | P0 Core | The system shall show the original statement and structured draft for patient review and correction. On confirmation it shall validate the structure and retain confirmation and source metadata, including patient edits where captured. |
| FR-11 | P0 Core | The system shall release an encounter from `INTAKE_PENDING` only after a valid intake confirmation or an explicit, confirmed skip on a revisiting encounter. A new encounter requires substantive confirmed intake. |
| FR-12 | P0 Core | The system shall show the patient their encounter status and allow the patient to end their own encounter. Ending the encounter shall close its doctor access. |

### 4.3 Doctor consultation

| ID | Priority / scope | Requirement |
| --- | --- | --- |
| FR-13 | P0 Core | The system shall list a doctor's queued encounters and allow the assigned doctor to review and start a ready encounter through valid queue transitions. |
| FR-14 | P0 Core | The cockpit shall present current confirmed intake, including source text and structured fields, along with the encounter's notes and diagnostic orders. For an open revisiting encounter it shall provide that doctor's prior encounter information and the patient's published lab observations. |
| FR-15 | P0 Core | The doctor original-PDF endpoint shall require an assigned, open, intake-ready revisiting encounter, a published report for the same patient, and a corresponding order owned by that doctor. The source encounter shall be verified when the order references one. |
| FR-16 | P0 Core | The system shall let the assigned doctor save encounter notes in an active consultation and retain the doctor, patient, and encounter references. |
| FR-17 | P1 Conditional | With the translation service configured, the system shall accept individually recorded patient and doctor turns using supported languages. It shall display the original and translated text, provide translated speech for playback, and retain the turn text and language metadata. |
| FR-18 | P0 Core | The system shall let the assigned doctor order a diagnostic test from an active consultation. It shall associate the order with the visit and notify the patient so the order can be selected during laboratory consent. |
| FR-19 | P0 Core | The system shall prepare an encounter summary draft from available intake, turns, and notes for the doctor to review and edit. Doctor-initiated closure shall require a confirmed summary and shall end the doctor's access through that encounter. |

### 4.4 Laboratory consent, processing, and publication

| ID | Priority / scope | Requirement |
| --- | --- | --- |
| FR-20 | P0 Core | The system shall allow the patient to authorize an eligible diagnostic order or an offered standalone test for a selected laboratory. A standalone request shall carry its test type with no diagnostic order. |
| FR-21 | P0 Core | The system shall reuse a matching active request on repeated consent, reject fulfilled orders, and support a new approval of an eligible cancelled request. Independent eligible orders shall remain independently actionable. |
| FR-22 | P0 Core | The system shall allow the approved laboratory to work on its own requests. Patient identity access shall require an owned active grant and expose the approved identity fields of name, date of birth or age, gender, and phone, along with the request context. |
| FR-23 | P0 Core | The system shall accept an original PDF up to 10 MiB for an owned active grant, save its bytes in private storage, and record the source filename, type, size, and SHA-256 digest. Invalid input shall return a usable error and remain unpublished. |
| FR-24 | P0 Core | The system shall extract patient context and candidate observations from a supported PDF. It shall normalize known test aliases, preserve source information, and validate values, units, coverage, reference intervals, and plausibility for the requested test. |
| FR-25 | P0 Core | The system shall expose review blockers and allow an authorized operator to compare reviewable observations with the original and verify or correct them through the review workflow. Saved corrections shall be revalidated and recorded. |
| FR-26 | P0 Core | The system shall allow an authorized operator to replace or remove an eligible unpublished upload using the current workflow revision and archive the previous report, original-file reference, and observations. Replacement shall keep the report and grant association. Removal shall return the grant to the upload worklist. |
| FR-27 | P0 Core | The system shall let the owning laboratory cancel an active request with a reason. It shall close the grant, cancel any linked unpublished report, and notify the patient. |
| FR-28 | P0 Core | The API shall allow publication only for an eligible report under an owned active grant, with the requested test, matched patient identity, valid extraction, complete coverage, valid finite observations, and original-file metadata. It shall require explicit source-review confirmation when the name matches but secondary identity evidence is insufficient. |
| FR-29 | P0 Core | The system shall publish the report, expire its grant, complete the linked order when present, and persist publication notification and audit events in one database transaction. |
| FR-30 | P0 Core | The API shall prevent an expired or cancelled grant from authorizing active request operations. Published reports shall reject replacement and removal through the draft recovery endpoints. |

### 4.5 Results, notification, and assistance

| ID | Priority / scope | Requirement |
| --- | --- | --- |
| FR-31 | P0 Core | The system shall let patients list and open their own published reports across laboratories, displaying the laboratory, publication details, observations, units, reference intervals and flags when available, and a download of the unchanged original PDF. |
| FR-32 | P1 Core | The system shall expose the patient's timeline and in-app notifications for diagnostic orders, report publication, and cancelled requests, with patient-scoped read controls. |
| FR-33 | P1 Core | The system shall provide educational report explanations and shall restrict report chat context to the authenticated patient's selected published report. It shall ground explanations in available observations and use deterministic or preset handling for supported cases where applicable. |
| FR-34 | P1 Conditional | When MediBot is deployed, the patient app shall send the user's question, locale, and chat history to its separate assistant API and display the reply or a recoverable error. A MediBot outage shall leave core visit and report functions available. |
| FR-35 | P1 Core | The landing and patient interfaces shall offer English, Gujarati, Hindi, and Marathi localization for the supported UI flows. When configured, the consultation bridge shall offer those languages plus Tamil, Telugu, Kannada, Malayalam, Bengali, and Punjabi independently of the UI locale. |

## 5. Use cases

| Use case and actor | Preconditions | Main flow | Exceptions and postcondition |
| --- | --- | --- | --- |
| UC-01 Sign in and resume provider flow — Patient | Phone can be verified. Provider code may be present. | Enter phone, verify OTP, register when required, continue to home or the identified provider. | Invalid/expired OTP permits a new attempt. Invalid provider permits retry. Success yields an authenticated session and the intended destination. |
| UC-02 Check in and join queue — Patient | Signed-in patient, resolvable doctor, and no conflicting open encounter. | Confirm doctor, choose visit type, grant access, enter and review intake, then confirm. A revisiting patient may confirm a skip. | Denied microphone supports text. Invalid intake remains pending. Successful confirmation makes the visit available to the assigned doctor. |
| UC-03 Consult and order tests — Doctor | Doctor owns an open, intake-ready encounter. | Review the patient, start the consultation, inspect current intake and permitted history, optionally translate turns, write notes or place orders, then review and confirm the summary and close. | An unconfirmed summary blocks doctor closure. The patient may end their own encounter. Successful closure revokes doctor access through that encounter. |
| UC-04 Authorize a lab request — Patient | Signed-in patient and eligible laboratory. | Confirm the lab and select a pending order or offered standalone test. Approve identity sharing. | Declining creates no grant. Repeated consent reuses the matching active request. Success adds work to the authorized laboratory's worklist. |
| UC-05 Verify and publish a report — Laboratory operator | Owned active grant, confirmed patient identity, and original PDF. | Open the request, upload the PDF, compare extracted values with the original, resolve any review items, confirm source review if required, and publish. | Structural, identity, or validation blockers require recovery before publication. Success publishes a result, ends grant access, and completes any associated order. |
| UC-06 Recover or cancel a report request — Laboratory operator | Owned active grant. Draft recovery additionally requires an eligible unpublished report and current revision. | Replace the draft with a new source, remove the draft for reupload, or cancel the request with a reason. | Stale edits are rejected. Replace/remove preserves the prior source snapshot. Cancellation ends grant access and notifies the patient. |
| UC-07 Retrieve and understand results — Patient | Signed-in patient with an owned published report. | Open the results list or publication notification, view observations and explanation, and download the PDF or ask a report question. | Unpublished or other patients' reports are inaccessible. An unavailable assistant leaves the verified report view and source download available. |

## 6. Business rules and state transitions

### 6.1 Access rules

| Resource | Authorized access and conditions |
| --- | --- |
| Provider resolution | Public provider metadata. The QR identifies a provider and conveys no access to patient records. |
| Patient encounter and intake | The owning patient may manage their active visit. The assigned doctor may access the intake-ready encounter within its open lifecycle. |
| Doctor history | During an eligible revisit, the assigned doctor can see patient published observations and prior consultation records from the same doctor–patient pair. Doctor PDF access has the additional order and source checks in FR-15. |
| Lab identity and active report | The owning laboratory requires an active grant. The grant scopes which patient's approved fields and which request may be worked on. A lab has no authority over another lab's records or the patient's prior clinical history. |
| Patient published report and source | The authenticated owning patient may view and download the published report regardless of whether the original grant or doctor's encounter remains active. |
| Audit records | Authorized operational access follows the specific API scope. Events reference actors, resource, outcome, timestamps, and patient where applicable. |

### 6.2 State rules

```mermaid
stateDiagram-v2
    [*] --> INTAKE_PENDING: encounter created and open
    INTAKE_PENDING --> WAITING: confirm intake or permitted skip
    WAITING --> DOCTOR_REVIEWING: assigned doctor reviews
    WAITING --> CALLED: assigned doctor starts
    DOCTOR_REVIEWING --> CALLED: assigned doctor starts
    CALLED --> CLOSED: doctor confirms summary and ends
    INTAKE_PENDING --> CLOSED: patient ends
    WAITING --> CLOSED: patient ends
    DOCTOR_REVIEWING --> CLOSED: patient ends
    CALLED --> CLOSED: patient ends
    CLOSED --> [*]
```

The diagram combines the encounter lifecycle with the normal queue progression. `OPEN` and `CLOSED` are encounter lifecycle states. `INTAKE_PENDING`, `WAITING`, `DOCTOR_REVIEWING`, and `CALLED` are the normal persisted queue states. The current start endpoint sets `CALLED` and a start timestamp. The API also recognizes `IN_CONSULTATION` as a started queue state. Queue advance must preserve confirmed intake and must never move an already advanced queue back to `WAITING` on a confirmation retry.

| Entity | States and transition conditions |
| --- | --- |
| Consultation summary | `DRAFT` → `CONFIRMED` after doctor review. The data model keeps one current summary per encounter. |
| Diagnostic order | `ORDERED` → `COMPLETED` on publication of its authorized report. |
| Lab access grant | `ACTIVE` → `EXPIRED` on publication, or `ACTIVE` → `CANCELLED` on cancellation. `EXPIRED` is an event-driven access state. |
| Diagnostic report | An uploaded draft moves through `UPLOADED`, `PROCESSING`, and/or `NEEDS_REVIEW` to `PUBLISHED` once all gates pass. Cancellation may produce `CANCELLED`; removal archives and removes the unpublished draft from active work. `PROCESSING` can remain after extraction while the report awaits publication. |
| Observation | `OK` or `NEEDS_REVIEW` describes validation. `HIGH`, `LOW`, `NORMAL`, or an absent flag describes comparison with the available reference interval. The two classifications are independent. |

### 6.3 Data integrity and error rules

- A missing source reference interval shall remain absent. Ambiguous units or values shall preserve source evidence and require review where the validator cannot resolve them.
- A mismatch between the source patient identity and the grant shall block publication. Reviewable value errors may be corrected. A structurally incomplete or unreadable source shall require a usable source before publication.
- The system shall reject unauthorized access, mismatched ownership and invalid state changes on the server. Invalid input, missing resources, state conflicts, and runtime failures shall return a status and an actionable error for the consuming client.
- Retry of intake confirmation shall preserve already-confirmed data and recover a pending queue update. Eligible draft revision actions shall reject stale versions. A failed publication transaction shall leave the associated persistent workflow states consistent.

## 7. Data requirements and ER diagrams

### 7.1 Modeling conventions

The diagrams show logical entities backed by MongoDB collections. `PK` refers to the MongoDB document `_id`, `FK` to an application-managed reference, and `UK` to a unique key. An object reference is enforced by the application and indexes where configured. `||` means exactly one, `o|` at most one, and `o{` zero or more. Dotted connectors represent non-identifying relationships. Some repeated contextual links appear in the data dictionary to keep the diagrams readable.

### 7.2 ER diagram — Identity and consultation

```mermaid
erDiagram
    USER ||..o| PATIENT : has_profile
    USER ||..o| DOCTOR : has_profile
    USER |o..o| LABORATORY : can_own
    AUTH_CHALLENGE ||..o| PENDING_PROVIDER_VISIT : preserves_destination
    DOCTOR |o..o{ PENDING_PROVIDER_VISIT : identifies_doctor
    LABORATORY |o..o{ PENDING_PROVIDER_VISIT : identifies_lab
    PATIENT ||..o{ ENCOUNTER : attends
    DOCTOR ||..o{ ENCOUNTER : conducts
    ENCOUNTER ||..o| SYMPTOM_INTAKE : captures
    ENCOUNTER ||..o{ CONSULTATION_NOTE : documents
    ENCOUNTER ||..o{ CONSULTATION_TURN : records
    ENCOUNTER ||..o| CONSULTATION_SUMMARY : summarizes
    ENCOUNTER |o..o{ DIAGNOSTIC_ORDER : originates
    PATIENT ||..o{ DIAGNOSTIC_ORDER : receives
    DOCTOR ||..o{ DIAGNOSTIC_ORDER : places

    USER {
        ObjectId _id PK
        string phone UK
        string role
    }
    PATIENT {
        ObjectId _id PK
        ObjectId user_id FK,UK
        string patient_identifier UK
    }
    DOCTOR {
        ObjectId _id PK
        ObjectId user_id FK,UK
        string qr_code_id UK
    }
    LABORATORY {
        ObjectId _id PK
        ObjectId user_id FK,UK
        string qr_code_id UK
    }
    AUTH_CHALLENGE {
        ObjectId _id PK
        string phone
        string code_hash
        date expires_at
    }
    PENDING_PROVIDER_VISIT {
        ObjectId _id PK
        string login_attempt_id FK,UK
        ObjectId provider_id FK
        string provider_type
        date expires_at
    }
    ENCOUNTER {
        ObjectId _id PK
        ObjectId patient_id FK
        ObjectId doctor_id FK
        string visit_type
        string status
        string queue_status
    }
    SYMPTOM_INTAKE {
        ObjectId _id PK
        ObjectId encounter_id FK,UK
        ObjectId patient_id FK
        string input_mode
    }
    CONSULTATION_NOTE {
        ObjectId _id PK
        ObjectId encounter_id FK
        ObjectId doctor_id FK
        ObjectId patient_id FK
    }
    CONSULTATION_TURN {
        ObjectId _id PK
        ObjectId encounter_id FK
        int turn_number
        string speaker
    }
    CONSULTATION_SUMMARY {
        ObjectId _id PK
        ObjectId encounter_id FK,UK
        string status
    }
    DIAGNOSTIC_ORDER {
        ObjectId _id PK
        ObjectId encounter_id FK
        ObjectId patient_id FK
        ObjectId doctor_id FK
        string test_type
        string status
    }
```

`PendingProviderVisit.login_attempt_id` stores a string representation of the challenge ID. Its provider reference identifies either a doctor or a laboratory according to `provider_type`. References from transient context may survive briefly until TTL cleanup. The order schema allows a missing encounter on legacy data. A normal cockpit-created order links to its active encounter.

### 7.3 ER diagram — Laboratory requests, reports, and events

```mermaid
erDiagram
    PATIENT ||..o{ LAB_ACCESS_GRANT : authorizes
    LABORATORY ||..o{ LAB_ACCESS_GRANT : receives
    DIAGNOSTIC_ORDER |o..o{ LAB_ACCESS_GRANT : can_generate
    PATIENT ||..o{ DIAGNOSTIC_REPORT : owns
    LABORATORY ||..o{ DIAGNOSTIC_REPORT : produces
    DIAGNOSTIC_ORDER |o..o{ DIAGNOSTIC_REPORT : can_source
    LAB_ACCESS_GRANT |o..o| DIAGNOSTIC_REPORT : links_current_report
    DIAGNOSTIC_REPORT ||..o| REPORT_FILE : preserves_current_original
    DIAGNOSTIC_REPORT ||..o{ LAB_OBSERVATION : contains
    DIAGNOSTIC_REPORT |o..o{ REPORT_REVISION : has_archived_snapshots
    LAB_ACCESS_GRANT ||..o{ REPORT_REVISION : scopes_archive
    PATIENT ||..o{ NOTIFICATION : receives
    DIAGNOSTIC_REPORT |o..o{ NOTIFICATION : can_trigger
    PATIENT |o..o{ AUDIT_EVENT : can_concern
    ENCOUNTER |o..o{ AI_ARTIFACT : can_source
    DIAGNOSTIC_REPORT |o..o{ AI_ARTIFACT : can_source

    LAB_ACCESS_GRANT {
        ObjectId _id PK
        ObjectId patient_id FK
        ObjectId laboratory_id FK
        ObjectId diagnostic_order_id FK
        ObjectId report_id FK
        ObjectId published_report_id FK
        string requested_test_type
        string status
    }
    DIAGNOSTIC_REPORT {
        ObjectId _id PK
        ObjectId patient_id FK
        ObjectId laboratory_id FK
        ObjectId diagnostic_order_id FK
        ObjectId lab_access_grant_id FK,UK
        string test_type
        string status
        int workflow_revision
    }
    REPORT_FILE {
        ObjectId _id PK
        ObjectId report_id FK,UK
        string storage_key
        string sha256
    }
    LAB_OBSERVATION {
        ObjectId _id PK
        ObjectId report_id FK
        string test_name_original
        string test_name_normalized
        number value
        string unit
        string validation_status
    }
    REPORT_REVISION {
        ObjectId _id PK
        ObjectId report_id FK
        ObjectId lab_access_grant_id FK
        int workflow_revision
        string action
    }
    NOTIFICATION {
        ObjectId _id PK
        ObjectId patient_id FK
        ObjectId report_id FK
        string type
    }
    AUDIT_EVENT {
        ObjectId _id PK
        ObjectId patient_id FK
        string actor_id
        string resource_id
        string action
        string outcome
    }
    AI_ARTIFACT {
        ObjectId _id PK
        ObjectId encounter_id FK
        ObjectId report_id FK
        string source_reference
    }
```

Grant references are optional on the report schema for existing data. Live lab processing and publication require an active grant. A grant can reference its current report and later its published report. An order can have request history, with successful publication completing the order. A revision retains the archived report ID even if the current draft has been removed. An `AIArtifact` requires at least one source reference to an encounter or report. The model's presence does not imply that all generated outputs are stored in this collection.

### 7.4 Data dictionary

| Model | Key data and constraints |
| --- | --- |
| `User` | Role, phone and account name. Phone is sparsely unique. A role determines the corresponding profile type. |
| `Patient` | Unique account reference and unique platform `patient_identifier`. Name, phone, date of birth or age, and gender form the patient profile. The platform ID and MongoDB `_id` serve different purposes. |
| `Doctor`, `Laboratory` | Provider name, unique QR identifier, profile fields, and unique account reference where present. Laboratory also carries approval status. |
| `AuthChallenge` | Phone, purpose, OTP hash, expiry, attempts and consumption data. The expiry field is indexed for TTL cleanup. |
| `PendingProviderVisit` | Unique login attempt, provider type, ID and code, lifecycle, and expiry. Consumed after login/registration and subject to TTL cleanup. |
| `Encounter` | Required patient and doctor references, visit type, lifecycle and queue status, and timestamps. A partial unique index allows only one open encounter per patient. |
| `SymptomIntake` | Unique encounter reference, patient, mode, original transcript, structured fields, provenance, confirmation and audio handling metadata. |
| `ConsultationNote` | Encounter, doctor, patient and note text. The consultation workflow loads the current note by encounter. |
| `ConsultationTurn` | Encounter, doctor, patient, speaker, source/target languages, transcript and translation. Encounter and turn number are unique together. |
| `ConsultationSummary` | Unique encounter reference, doctor, patient, text, draft/confirmed state, and confirmation metadata. |
| `DiagnosticOrder` | Patient, doctor, optional encounter link in schema, test type and order state. |
| `LabAccessGrant` | Patient, lab, optional order, request source and test, shared fields, status, report references, and cancellation metadata. |
| `DiagnosticReport` | Patient and laboratory references, optional order and grant references, test type, report lifecycle, extraction and identity metadata, review blockers, revision counter, publication time, and patient insights. |
| `LabObservation` | Required report, normalized test name, numeric value, unit, range, flag, source and review metadata. |
| `ReportFile` | Unique report reference, storage key or file path, source filename, MIME type, size, and SHA-256 digest. The original bytes reside in configured private file storage. |
| `ReportRevision` | Report, grant, laboratory and patient IDs with archived snapshots, action, actor, and timestamp. Report ID and workflow revision are unique together. |
| `Notification` | Required patient, type, message, read state, and optional doctor, encounter, order, report, and grant links. |
| `AuditEvent` | Actor and resource identifiers, action, outcome, details, timestamp, and optional patient reference. Actor and resource identifiers vary by event type. |
| `AIArtifact` | Optional encounter and report references with at least one required by validation, plus typed artifact content and source reference. |

### 7.5 Lifecycle and retention

OTP challenges and pending provider context expire automatically. Raw intake and consultation audio is processed transiently by the core application. Retained clinical records include transcript text, structured intake, notes, consultation turns and summaries, published observations, original PDFs, provenance, and relevant audit events. Ending access leaves retained workflow records governed by their own authorization rules. Archived source files are referenced by report revisions. Production retention and deletion intervals, backup retention, and external-provider processing terms require a deployment decision.

## 8. Non-functional requirements

| ID | Priority / scope | Requirement and measurable check |
| --- | --- | --- |
| NFR-01 | P0 Core | Every protected workflow API shall validate the bearer token, expected role, resource ownership, and relevant lifecycle state. Verify with cross-patient, cross-doctor, cross-lab, expired grant, closed encounter, and invalid-session requests. |
| NFR-02 | P0 Core | The system shall store OTP hashes and enforce a five-minute OTP lifetime. Default registration tokens and session tokens shall expire after ten minutes and eight hours respectively. Verify with time-controlled auth tests and persisted challenge inspection. |
| NFR-03 | P0 Core | Report originals shall be retrieved only through authorized workflows. Their stored SHA-256 digests shall match uploaded bytes, and an authorized download shall reproduce those bytes. Verify with a fixture and matching hashes. |
| NFR-04 | P0 Core | Report publication shall be atomic. Missing prerequisites, transaction failures, and conflicting state updates shall leave no partial publication, order completion, grant expiry, or publication notification. Verify on transaction-capable MongoDB. |
| NFR-05 | P0 Core | The system shall bound extraction with a configurable timeout, defaulting to 180 seconds. It shall report unavailable extraction or timeout without publishing an incomplete result. Verify by simulating each failure. |
| NFR-06 | P0 Core | Significant access decisions and workflow changes shall emit audit records where specified by the relevant workflow, including closure, report revisions, publication and grant expiry. Verify actor, resource and outcome references across a synthetic workflow. |
| NFR-07 | P0 Core | The system shall preserve intake source text and distinguish patient-confirmed data, doctor-authored content, laboratory-verified results, and generated guidance. Verify the stored source and displayed labels for review and result scenarios. |
| NFR-08 | P1 Core | Core check-in and report retrieval shall remain usable when optional speech or assistant capabilities fail. Verify typed intake, manual provider code entry, and published report access with optional integrations unavailable. |
| NFR-09 | P1 Core | The core API and MediBot shall expose their health endpoints. The project shall provide reproducible configuration guidance and synthetic-fixture workflows for local verification. Verify the documented startup, health checks, and fixture path in a configured environment. |
| NFR-10 | P0 Release gate | A real-data deployment shall use HTTPS, private storage, restricted deployed origins, environment-managed secrets, and a verified patient OTP delivery channel. Provider identity shall be verified independently of public provider codes and phone numbers. Verify transport, configuration and sign-in controls before deployment. |
| NFR-11 | P0 Release gate | A real-data deployment shall enforce approved retention, access, backup and recovery policies across MongoDB, original PDFs, archives and configured speech/AI services. Verify by restoring a database and its matching PDF set, validating checksums, and exercising the approved deletion and access procedures. |
| NFR-12 | P1 Release gate | The release owner shall approve response-time budgets, expected concurrent load, availability and recovery objectives, and the supported browser/accessibility test matrix. Verify sign-off and run those checks before operational acceptance. |
| NFR-13 | P0 Release gate | A real-data deployment shall protect authentication and upload services against repeated requests and untrusted files, isolate demo-only behavior, and keep OTPs and health content out of routine operational logs. Verify the configured request, file-processing and logging controls. |

## 9. Verification and traceability

### 9.1 Acceptance scenarios

| Test ID | Acceptance scenario and pass condition |
| --- | --- |
| AT-01 | Sign in as an existing patient and register as a new patient by OTP. Validate account reuse, unique Patient ID creation, QR context recovery, OTP expiry/reuse rejection, and failed provider resolution. Confirm public workspace and provider QR links point to the configured destination. |
| AT-02 | Check in for new and revisiting encounters. Test typed/voice fallback, source retention, edited confirmation, permitted skip, rejection of a new-visit skip, one-open-encounter enforcement, state restoration, and safe confirmation retry. |
| AT-03 | Run a doctor consultation and check queue ownership, intake visibility, prior-record scoping, translation with eligible configuration, notes, order creation, confirmed summary, and doctor or patient closure. Verify closed-encounter denial and the narrow original-PDF authorization. |
| AT-04 | Approve two eligible orders and a standalone request. Check that a repeated consent reuses its request, fulfilled orders are rejected, identity is limited to agreed fields, and another lab cannot act on the grant. Test cancellation and eligible reapproval. |
| AT-05 | Upload supported text PDF fixtures and a scanned fixture with OCR enabled. Confirm limits, PDF checksum, aliases, source context, coverage and plausible/abnormal distinctions. Verify failures for incomplete, mismatched, malformed and unavailable-runtime cases. |
| AT-06 | Compare a reviewable draft with its source, correct or verify a value, revalidate, and publish. Test stale revision rejection, file replacement and removal, archived source preservation, missing original, and explicit secondary-identity sign-off. |
| AT-07 | Publish a valid ordered report. Verify report visibility, original bytes, grant expiry, completed order, matching notification and audit events. Force a publication failure and verify all persistent publication changes roll back. Repeat publication for a standalone request. |
| AT-08 | Test patient timeline, notification read state, report details, report chat ownership, and MediBot degradation. Switch all four supported UI locales and check the core localized flows. |
| AT-09 | Exercise expired or invalid credentials, denied cross-role and cross-owner access, and extraction timeouts. Verify significant audit events and health endpoints and test configured startup with synthetic data. |
| AT-10 | Review operational approval evidence and test deployment security, request controls, logging, privacy/retention, backup restoration, performance, recovery, accessibility, and supported browsers when the release-gate policies and targets are approved. |

### 9.2 Requirements traceability matrix

File and directory references are evidence locations. Acceptance scenarios extend the currently automated coverage where required.

| Requirements | Use cases | Acceptance | Repository evidence |
| --- | --- | --- | --- |
| FR-01–FR-06, NFR-02 | UC-01 | AT-01, AT-09 | [Auth routes](lab/server/src/routes/authRoutes.js), [provider routes](lab/server/src/routes/providerRoutes.js), [token service](lab/server/src/security/tokens.js), [demo operations](DEMO_OPERATIONS_GUIDE.md) |
| FR-07–FR-12, NFR-07–NFR-08 | UC-02 | AT-02, AT-03, AT-08 | [Patient intake route tests](lab/server/test/patientIntakeRoutes.test.js), [clinical intake tests](lab/server/test/clinicalIntake.test.js), [encounter state tests](patient/ui/test/encounterState.test.js) |
| FR-13–FR-19 | UC-03 | AT-03 | [Doctor routes](lab/server/src/routes/doctorRoutes.js), [backend outcomes tests](lab/server/test/backendOutcomes.test.js), [workflow guard tests](lab/server/test/workflowGuards.test.js) |
| FR-20–FR-22, FR-27 | UC-04, UC-06 | AT-04, AT-06 | [Patient routes](lab/server/src/routes/patientRoutes.js), [lab access middleware](lab/server/src/middleware/labAccess.js), [lab recovery tests](lab/server/test/labReportRecovery.test.js) |
| FR-23–FR-26, NFR-03, NFR-05 | UC-05, UC-06 | AT-05, AT-06, AT-07, AT-09 | [Lab routes](lab/server/src/routes/labRoutes.js), [Python bridge](extraction/bridge.py), [extraction tests](extraction/tests), [lab recovery tests](lab/server/test/labReportRecovery.test.js) |
| FR-28–FR-31, NFR-01, NFR-04, NFR-06 | UC-03, UC-05, UC-07 | AT-03, AT-06, AT-07, AT-09 | [Lab routes](lab/server/src/routes/labRoutes.js), [lab recovery tests](lab/server/test/labReportRecovery.test.js), [backend outcomes tests](lab/server/test/backendOutcomes.test.js) |
| FR-32–FR-35 | UC-07 | AT-08 | [Backend outcomes tests](lab/server/test/backendOutcomes.test.js), [report insights tests](lab/server/test/reportInsights.test.js), [MediBot API](patient/backend/README.md) |
| NFR-09 | Operational verification | AT-09 | [Core API startup](lab/server/src/server.js), [database guide](lab/server/DATABASE.md), [demo operations](DEMO_OPERATIONS_GUIDE.md) |
| NFR-10–NFR-13 | Operational acceptance | AT-10 | Release evidence to be supplied by the deployment owner. |

### 9.3 Verification environments and acceptance criteria

- Run the core Node.js suite using `npm test` in `lab/server`. Provide `TEST_MONGO_URI` pointing to an isolated test replica set to include the database-backed lab report recovery test. Run the patient encounter-state tests in `patient/ui` and the Python extraction suite using `python -m pytest extraction/tests` from the repository root.
- Exercise the canonical workflows with synthetic accounts and PDFs. Run provider-dependent voice, translation, chat and OCR checks in a configured environment. Classify unavailable prerequisites as skipped or blocked in the acceptance record.
- Baseline acceptance requires passing the applicable P0 scenarios and recording the result of each P1 and conditional check. Real-data release additionally requires approved targets and passing release-gate evidence. Source inspection identifies expected behavior. End-to-end sign-off requires execution evidence.

| Verification during SRS preparation | Result |
| --- | --- |
| Core Node.js suite | 54 passed. The transaction-backed lab report recovery test was skipped because an isolated `TEST_MONGO_URI` was not provided for this run. |
| Patient encounter-state test | 1 passed. |
| Focused Python ordered-report and generic-format tests | 9 passed. |
| Full Python extraction suite | Collection stopped in three modules because the `vision` test imports could not resolve `preprocessor`, `pdf_classifier`, and `scanned_pdf_reader`. |
| End-to-end and integration acceptance | Live provider calls, deployment controls, and the complete seeded workflow still require environment-specific verification. |

## 10. Open decisions, risks, and boundaries

| ID | Observed baseline or unresolved decision | Acceptance impact |
| --- | --- | --- |
| OD-01 | The product specification calls for broad published-report history during both visit types. The current cockpit returns published observations on revisits, and its original-PDF endpoint further requires a doctor-owned order. | Resolve the desired access policy with the product owner. Update FR-14/FR-15 and AT-03 if broader access is approved. |
| OD-02 | The doctor order form offers `HEMOGLOBIN_HPLC`. The live extraction bridge profiles cover `CBC`, `HEMOGLOBIN`, and `PLATELET_COUNT`. | Decide whether to add a validated HPLC profile or restrict the order catalogue. Until then, HPLC lacks end-to-end acceptance. |
| OD-03 | Development uses terminal OTP delivery, provider phone/code sign-in, and automatically approved lab self-registration. | The production owner must settle provider verification, laboratory approval, secure OTP, access review, and operational monitoring before NFR-10 and NFR-13 can pass. |
| OD-04 | The baseline uses file-backed PDF storage. Long-term hosting topology, retention and deletion periods, provider processing terms, backup targets, and restore objectives are open. | Define policies for all retained copies, including revisions, and demonstrate recovery under the chosen topology. |
| OD-05 | No approved benchmark, sustained load target, accessibility conformance target, supported browser matrix, or availability commitment is established in the reviewed project guides. | Approve measurable targets and acceptance environments for NFR-12. |
| OD-06 | Scanned PDFs depend on OCR runtime configuration and document quality. The core demonstration emphasizes a digital CBC PDF. | Track scanned-PDF acceptance separately using representative synthetic fixtures and required coverage checks. |
| OD-07 | The historical product spec emphasizes fixed-template explanations. The repository includes report-grounded chat and a separate general assistant with optional model-backed generation. | Confirm deployment policies for generated educational content and external processing before enabling real-data use. |

The baseline scope covers outpatient intake, consultation support, lab extraction, human verification, and result delivery. Emergency triage, autonomous diagnosis or treatment, payment/insurance processing, external record exchange, and a production administrator workflow are outside this specification's accepted baseline. Image-only uploads through the lab portal are outside the current input contract. The standalone Python extraction tooling may support additional input types independently.

## 11. Glossary and references

| Term | Definition |
| --- | --- |
| Bounded access | Permission tied to a particular open encounter or active laboratory grant. |
| CBC | Complete blood count, the primary diagnostic panel in the demonstration. |
| Encounter | A doctor–patient consultation record that controls visit access and queue state. |
| Lab access grant | The patient's permission for a specified lab to work on a particular request and see the allowed identity fields. |
| Observation | A structured test result with source, value, unit, reference information, and validation state as available. |
| OCR | Optical character recognition used to recover text from scanned report pages. |
| OTP | One-time password used for patient phone verification. |
| Provenance | Information identifying who supplied, generated, edited, confirmed, or published a clinical record or field. |
| Reference interval | The range used to flag a reported measurement as high, low or within range. |
| Workflow revision | Counter used to detect stale updates and associate archived report snapshots with the draft version. |

- [Product workflow and system specification](materials/SwasthSetu_2_0_FINAL_Source_of_Truth.md)
- [Project guide and implementation walkthrough](PROJECT_GUIDE.md)
- [Demonstration and operations guide](DEMO_OPERATIONS_GUIDE.md)
- [Core server and route implementations](lab/server/src)
- [Mongoose data models](lab/server/src/models) and [database setup](lab/server/DATABASE.md)
- [Report extraction bridge](extraction/bridge.py) and [OCR setup](doctor/docs/ocr_setup.md)
- [MediBot backend](patient/backend/README.md) and [synthetic report fixture catalog](lab/ui/public/demo-reports/catalog.json)

### Revision history

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 4 December 2026 | Initial SRS draft with requirements, workflow and ER diagrams, and acceptance traceability. |
