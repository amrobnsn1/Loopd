# Loopd

**Your referrals. Your choices. Your progress.**

A patient-directed referral management and tracking application built using
SMART on FHIR R4.

Developed for the HL7 Break the Code Fall 2026 credential.

Loopd is an educational prototype using synthetic patient data.

## Application and repository

- [Launch Loopd](https://amrobnsn1.github.io/Loopd/)
- [Source code](https://github.com/amrobnsn1/Loopd)
- [SMART Health IT Sandbox](https://launch.smarthealthit.org/)

## Launch instructions

1. Open https://amrobnsn1.github.io/Loopd/
2. Select Sign in.
3. Complete the standalone patient sign-in through the SMART Health IT
   R4 sandbox.
4. Search for the synthetic patient Abdul Koepp, born August 3, 1956,
   if available.
5. Complete the sandbox authorization process.
6. The browser returns to the Loopd patient dashboard.
7. Review the patient's orders, referrals, latest results and health summary.
8. Locate Referral to Pain Management and expand Referral progress.

A successful launch displays the selected patient's information and
available clinical records.

The recommended synthetic patient previously had a Pain Management
referral with order ID 3065545. Sandbox records can change. Other
patients may have different records or no eligible referrals.

No separate application installation or manual SMART configuration
is required for this hosted demonstration.

### Demonstrating referral sharing

1. Select an eligible specialist referral.
2. Choose Share order only or Share order and intake information.
3. Review the information included in the preview.
4. Select Check encryption.
5. Confirm that encryption is verified and the decrypted content matches
   the original preview.
6. Select Approve and create QR code.
7. Select Open in a new tab to demonstrate the receiving office.
8. Review the automatically populated referral intake information.

Use synthetic information only. Keep the generated QR code private.

### Demonstrating the practice workflow

Keep the original patient tab open. Use the receiving office in another
tab within the same browser profile.

1. Select Acknowledge referral.
2. Select Accept referral.
3. Select Schedule appointment.
4. Enter a simulated appointment date, time and other applicable details.
5. Save the appointment.
6. Return to the patient dashboard and review Referral progress.
7. Confirm that the appointment information appears on the timeline.
8. Deactivate the sharing link when finished and sign out.

Practice updates are temporary and depend on an active session.
The practice workflow uses browser communication between tabs.
Opening the QR code on a separate phone demonstrates intake but does
not synchronize practice updates across devices.

---

## Requirement 1 — Working application and clear purpose

### Intended users

Loopd is designed for patients who need to manage specialist referrals
and understand the progress of their care.

### Problem addressed

Patients may experience difficulty determining whether a referral was
received, accepted, scheduled or completed. They may also be asked
to repeatedly provide information already available in their
electronic health record.

Loopd explores how interoperable health information can improve
patient participation, visibility and care coordination.

### Improvements beyond the starter application

The original SMART starter application focused on patient record
retrieval and summary sharing.

Loopd adds the following features.

- Patient-specific referral retrieval
- Interactive referral progress timeline
- Patient-controlled information sharing
- Encrypted QR-based referral sharing
- Automatically populated referral intake
- Simulated receiving and referring office workflows
- Appointment scheduling and rescheduling
- Appointment history and calendar export
- Diagnostic and specialist report demonstrations
- Simulated referral closure
- Clinical result history and health summaries
- Responsive patient-facing layouts

---

## Requirement 2 — FHIR data retrieval and use

Loopd connects to the SMART Health IT R4 sandbox using authorized,
patient-specific FHIR requests.

The application retrieves the selected patient's identity and
clinical information using the SMART JavaScript client.

### FHIR resources

| Resource | Purpose |
|---|---|
| Patient | Patient identity and available demographics |
| ServiceRequest | Orders and specialist referrals |
| Observation | Clinical measurements and test results |
| Condition | Problems and diagnoses |
| AllergyIntolerance | Available allergy records |
| MedicationRequest | Medication orders |
| Immunization | Vaccination history |
| Task | Referral-related workflow information |
| Appointment | Available appointment records |
| Encounter | Available visit information |
| DiagnosticReport | Diagnostic reports |
| Communication | Referral-related communication records |
| DocumentReference | Available consultation document references |

### Example requests

- `Patient/{patientId}`
- `ServiceRequest?patient={patientId}`
- `Observation?patient={patientId}`
- `Condition?patient={patientId}`
- `AllergyIntolerance?patient={patientId}`

The application uses patient context supplied during SMART
authorization to request the appropriate records.

It checks patient references before displaying returned information.
Referral-related clinical records are also checked for their
relationship to the selected referral.

Loopd recognizes a specific specialist referral using SNOMED CT
code 183524004. This prototype does not recognize every possible
specialist referral coding pattern.

### Relevant source files

- `index.html` — Patient retrieval and referral requests
- `dashboard.js` — Clinical results, history and health summaries
- `records.js` — Referral-linked clinical record searches
- `progress.js` — Referral timeline and appointment presentation

---

## Requirement 3 — SMART on FHIR workflow and settings

### Configuration

| Setting | Configuration |
|---|---|
| Launch type | Standalone patient launch |
| Sandbox | SMART Health IT |
| FHIR version | R4 |
| Client ID | `my_web_app` |
| Redirect URI | `https://amrobnsn1.github.io/Loopd/index.html` |
| SMART client library | fhirclient.js 3.0.1 |
| Authorization method | OAuth 2.0 authorization code flow |

### Launch type and FHIR server

The application uses a standalone patient launch.

The `launch.html` file constructs a SMART Health IT simulated
FHIR server URL using the following pattern.

`https://launch.smarthealthit.org/v/r4/sim/{encodedLaunchOptions}/fhir`

The `iss` setting identifies the FHIR server base URL.

The SMART client library uses server discovery to locate the
authorization and token endpoints.

### Client ID

The client ID identifies the public application to the sandbox's
authorization server.

It is a public identifier. The application does not embed a
confidential client secret in its browser code.

An access token is a separate credential issued during authorization
that permits authorized requests.

### Requested scopes

| Scope | Purpose |
|---|---|
| `launch/patient` | Request patient selection and context |
| `openid` | Request OpenID Connect authentication |
| `fhirUser` | Request the authenticated user's FHIR identity |
| `patient/Patient.read` | Read patient demographics |
| `patient/ServiceRequest.read` | Read orders and referrals |
| `patient/Observation.read` | Read results and measurements |
| `patient/Condition.read` | Read conditions |
| `patient/AllergyIntolerance.read` | Read allergy information |
| `patient/MedicationRequest.read` | Read medication orders |
| `patient/Immunization.read` | Read immunizations |
| `patient/Task.read` | Read referral-related tasks |
| `patient/Appointment.read` | Read appointment records |
| `patient/Encounter.read` | Read visit records |
| `patient/DiagnosticReport.read` | Read diagnostic reports |
| `patient/Communication.read` | Read communication records |
| `patient/DocumentReference.read` | Read document references |

The authorization server determines which requested scopes are
granted. Data availability depends on granted permissions, server
support and the selected patient's records.

### Starting authorization

The `launch.html` file calls:

`FHIR.oauth2.authorize()`

This function starts authorization using the configured client ID,
FHIR server, requested scopes and redirect URI.

The browser is directed to the SMART authorization server.

### Redirect URI

Following authorization, the browser returns to `index.html`.

The redirect URI identifies the application's authorized return
location. In a registered deployment, this URL must match the
client's registered redirect configuration.

### Completing authorization

The `index.html` file calls:

`FHIR.oauth2.ready()`

The SMART client library handles the authorization response,
exchanges the authorization code for an access token when needed
and prepares an authorized FHIR client.

The application then uses:

- `client.patient.id` to identify the selected patient.
- `client.patient.read()` to retrieve the patient resource.
- `client.request()` to retrieve authorized clinical records.

### Authorization sequence

1. Patient opens Loopd.
2. Loopd starts SMART authorization.
3. The SMART server authenticates the user and establishes patient context.
4. The browser returns with an authorization code.
5. The SMART client exchanges the code for an access token.
6. The authorized client requests patient-specific FHIR data.
7. Loopd processes and displays the returned information.

---

## Requirement 4 — Accurate and understandable information

Loopd presents clinical information using patient-facing cards,
status indicators, expandable histories and referral timelines.

The application distinguishes between unavailable information,
empty search results and unsuccessful data requests.

Examples include:

- No allergy records returned.
- Unable to load records.
- Test name unavailable.
- Order description unavailable.
- No orders returned for the selected patient.

Missing allergy information does not establish that a patient has
no known allergies.

Loopd uses available clinical descriptions and recognized LOINC
codes to label test results. When a descriptive name is unavailable,
the application can display the supplied code without assigning
an unsupported clinical meaning.

The referral creation date preserves the calendar date supplied
by the original FHIR record.

Appointment times include time zone information.

Clinical values may be rounded for display. The application does
not provide diagnostic interpretations or treatment recommendations.

The referral timeline distinguishes SMART sandbox information
from simulated practice events.

---

## Requirement 5 — Responsible development

### Synthetic data

Loopd uses synthetic patient information from the SMART Health IT
sandbox for educational demonstrations.

Real patient information should never be entered into this prototype.

### Secret protection

- No confidential client secret is embedded in the application.
- Access tokens are handled at runtime by the SMART client library.
- Passwords, access tokens and private sharing links must be excluded
  from public repositories, screenshots and submitted recordings.
- QR-based sharing requires explicit approval.
- The selected referral preview is encrypted before upload.
- Patients can request deactivation of a generated sharing link.

### Application limitations

Loopd is an educational prototype.

- It does not modify production medical records.
- Appointment scheduling and office communication are simulated.
- Practice reports and referral milestones are temporary.
- Practice updates depend on the active browser session.
- Available clinical information depends on the sandbox.
- The application cannot independently verify a clinician's identity
  or establish the authenticity of an order.
- QR sharing relies on an external demonstration service.
- Anyone possessing an active sharing link may be able to open it.
- Deactivation cannot remove previously downloaded copies.
- The application has not been validated for production clinical use.

### Development tools

Loopd uses HTML, CSS, JavaScript, the SMART on FHIR JavaScript
client, browser encryption capabilities, the JOSE library and
QR code generation.

AI-assisted development tools were used to support implementation,
debugging and learning.

---

## Requirement 6 — Kill the Clipboard

Loopd demonstrates a patient-controlled approach to reducing
repetitive referral intake paperwork.

### Information sharing options

**Share order only**

Includes the selected referral, patient name and date of birth.

**Share order and intake information**

Includes the selected referral, patient name, date of birth,
phone number and address when available.

The patient can review the selected information before approving
the sharing process.

### How it works

1. Loopd retrieves the selected patient's referral.
2. The patient chooses which information to share.
3. The application creates a limited FHIR Bundle containing
   Patient and ServiceRequest resources.
4. The patient reviews the preview.
5. Loopd encrypts the information using AES-256-GCM.
6. The application verifies that decryption reproduces the
   original preview exactly.
7. Following patient approval, the encrypted information is
   uploaded to the SMART Health Link demonstration service
   at api.vaxx.link.
8. Loopd generates a QR code and requests a 15-minute access period.
9. The recipient opens the link and decrypts the information
   on their device.
10. Available information automatically populates the referral
    intake form.

### Patient benefit

This workflow demonstrates how patients could share existing
electronic health information without repeatedly entering
demographic and referral details.

Patients control which supported information is included in
the sharing process.

### Future improvements

- Integration with authenticated healthcare organizations
- Production-grade security and privacy review
- Persistent referral tracking
- Verified provider communication
- Integration with scheduling systems
- Broader support for referral types and clinical terminology

---

## Project file overview

| File | Responsibility |
|---|---|
| `launch.html` | SMART authorization configuration |
| `index.html` | Patient dashboard and FHIR requests |
| `dashboard.js` | Clinical results and health information |
| `dashboard.css` | Dashboard presentation |
| `preview.js` | Referral preview and encryption verification |
| `share.js` | Encrypted sharing and link management |
| `receive.html` | Recipient decryption and automatic intake |
| `workflow.js` | Referral workflow rules |
| `workflow.css` | Referral workflow presentation |
| `progress.js` | Patient referral timeline |
| `practice.js` | Simulated office communication |
| `appointments.js` | Appointment scheduling and calendar export |
| `reports.js` | Simulated clinical reports |
| `records.js` | Referral-linked FHIR record searches |
| `office.html` | Referring provider practice interface |

## Standards and references

- [HL7 FHIR R4](https://hl7.org/fhir/R4/)
- [SMART App Launch](https://hl7.org/fhir/smart-app-launch/)
- [SMART Health IT](https://smarthealthit.org/)
- [SMART Health Links](https://hl7.org/fhir/uv/smart-health-cards-and-links/)
- [LOINC](https://loinc.org/)
- [SNOMED International](https://www.snomed.org/)

---

Loopd is an educational demonstration of patient-directed
interoperability and referral coordination.
