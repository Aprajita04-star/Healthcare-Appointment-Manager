# Healthcare Appointment and Follow-up Manager

A MERN-style healthcare appointment system for patients, doctors, and clinic admins. The app supports doctor profile management, slot generation, appointment booking with double-booking protection, symptom intake, LLM-assisted pre-visit and post-visit summaries, email notifications, medication reminders, and optional Google Calendar synchronization.

## Project Structure

```text
.
|-- backend/                 # Express API, MongoDB models, jobs, services
|-- frontend/                # React + Vite client
|-- API_ROUTES.md            # Additional route reference
|-- SCHEMA_DOCUMENTATION.md  # Additional database notes
|-- SETUP.md                 # Additional setup notes
`-- README.md
```
<h1> If you want to login to the admin then "username : admin@clinic.com" and "password: Admin@123 "</h1>
## Cleanup and Submission Notes

The source tree should not include generated dependencies or build artifacts.

- Excluded dependency folders: `node_modules/`, `*/node_modules/`
- Excluded build outputs: `dist/`, `*/dist/`, `.next/`, `out/`, `build/`, `coverage/`
- Excluded editor/system files: `.vscode/`, `.idea/`, `.DS_Store`, `Thumbs.db`
- Excluded secrets and runtime files: `.env`, `.env.*`, logs
- Keep `package-lock.json` files because they make dependency installation reproducible.

The root `.gitignore` already contains the required ignore rules. Before final submission, verify that `backend/node_modules/` and `frontend/node_modules/` are removed from the submitted folder.

## Prerequisites

- Node.js 18 or newer
- npm
- MongoDB Atlas or a local MongoDB instance
- SMTP credentials for real email delivery
- OpenAI-compatible LLM API key for AI summaries
- Google Cloud OAuth credentials for Calendar integration

## Environment Variables

Create `backend/.env`:

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database (use local MongoDB or MongoDB Atlas)
MONGO_URI=mongodb+srv://2k23csaiml2312523_db_user:Aprajita@healthcarecluster.njskrpd.mongodb.net/healthcare-appointment-manager?appName=healthcareCluster

# Auth
JWT_SECRET=your_development_secret_key_change_in_production
JWT_EXPIRES_IN=7d

# LLM (OpenAI-compatible)
LLM_API_KEY=sk-dummy-key-for-testing
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1

# Email (SMTP via Nodemailer)
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=dummy_key
EMAIL_FROM="Clinic Care <no-reply@clinic.com>"

# Google Calendar (OAuth 2.0)
GOOGLE_CLIENT_ID=dummy_id
GOOGLE_CLIENT_SECRET=dummy_secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback

# Background jobs
REMINDER_CRON=*/15 * * * *
EMAIL_RETRY_CRON=*/10 * * * *
MAX_EMAIL_RETRIES=5

```

Create `frontend/.env` if the frontend is served separately from the API:

```env
VITE_API_URL=http://localhost:5000/api
```

If the frontend is proxied to the backend, it can use the default `VITE_API_URL` fallback of `/api`.

## Setup Guide

1. Install backend dependencies.

   ```bash
   cd backend
   npm install
   ```

2. Install frontend dependencies.

   ```bash
   cd ../frontend
   npm install
   ```

3. Configure `backend/.env` and, if needed, `frontend/.env`.

4. Seed demo users and initial doctor slots.

   ```bash
   cd ../backend
   npm run seed
   ```

   Seeded credentials:

   | Role | Email | Password |
   | --- | --- | --- |
   | Admin | `admin@clinic.com` | `Admin@123` |
   | Doctor | `dr.smith@clinic.com` | `Doctor@123` |
   | Patient | `patient@example.com` | `Patient@123` |

5. Start the backend API.

   ```bash
   cd backend
   npm run dev
   ```

6. Start the frontend.

   ```bash
   cd frontend
   npm run dev
   ```

7. Open the Vite URL, usually `http://localhost:5173`.

## Production Build

```bash
cd frontend
npm run build
```

The generated `frontend/dist/` folder is a build artifact and should not be committed unless the deployment platform explicitly requires it.

## Authentication

Protected endpoints require a JWT bearer token:

```http
Authorization: Bearer <token>
```

Roles:

- `patient`: can search doctors, view slots, book appointments, manage own appointments, and link Calendar.
- `doctor`: can view own profile/appointments, create visit notes, and trigger post-visit summaries.
- `admin`: can create/update doctors, generate slots, mark leave days, and view all appointments.

## API Documentation

Base URL: `http://localhost:5000/api`

### Health

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/health` | Public | Returns API status and current server timestamp. |

### Auth and Calendar Linking

| Method | Endpoint | Auth | Body/Query | Description |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | Public | `{ "name", "email", "password", "phone?" }` | Registers a patient account only. |
| POST | `/auth/login` | Public | `{ "email", "password" }` | Returns `{ token, user }`. |
| GET | `/auth/me` | Any logged-in user | None | Returns the current user. |
| PUT | `/auth/me` | Any logged-in user | `{ "name", "email", "currentPassword", "newPassword?" }` | Updates the current user's display name/login email and optionally changes the password after verifying the current password. |
| GET | `/auth/google` | Any logged-in user | None | Returns a Google OAuth consent URL. |
| GET | `/auth/google/callback` | Google redirect | `code`, `state` query params | Exchanges OAuth code and stores Calendar tokens for the user id in `state`. |

Example login:

```json
{
  "email": "patient@example.com",
  "password": "Patient@123"
}
```

### Admin Endpoints

All admin endpoints require role `admin`.

| Method | Endpoint | Body/Query | Description |
| --- | --- | --- | --- |
| POST | `/admin/doctors` | `{ "name", "email", "password", "phone?", "specialisation", "slotDurationMinutes?", "workingHours?" }` | Creates a doctor user and doctor profile. |
| GET | `/admin/doctors` | None | Lists all doctor profiles with linked user details. |
| PUT | `/admin/doctors/:id` | `{ "specialisation?", "slotDurationMinutes?", "workingHours?", "bio?" }` | Updates a doctor profile. |
| POST | `/admin/doctors/:id/generate-slots` | `{ "fromDate?", "toDate?" }` | Generates open slots from working hours. Defaults to the next 14 days. |
| POST | `/admin/doctors/:id/leave` | `{ "date" }` | Marks doctor leave, blocks open/held slots, cancels affected appointments, removes Calendar events, and emails patients. |
| GET | `/admin/appointments` | None | Lists all appointments with patient, doctor, and slot details. |

Example doctor creation body:

```json
{
  "name": "Dr. Jane Smith",
  "email": "dr.smith@clinic.com",
  "password": "Doctor@123",
  "phone": "9999999999",
  "specialisation": "General Physician",
  "slotDurationMinutes": 30,
  "workingHours": [
    { "day": 1, "start": "09:00", "end": "13:00" },
    { "day": 2, "start": "09:00", "end": "13:00" }
  ]
}
```

`workingHours.day` uses JavaScript weekday numbering: `0` Sunday through `6` Saturday.

### Patient Endpoints

All patient endpoints require role `patient`.

| Method | Endpoint | Body/Query | Description |
| --- | --- | --- | --- |
| GET | `/patient/doctors` | Query: `specialisation?` | Searches doctors by partial, case-insensitive specialisation. |
| GET | `/patient/doctors/:id/slots` | Query: `from?`, `to?` | Lists open slots for a doctor. Defaults to now through 14 days ahead. |
| GET | `/patient/appointments` | None | Lists the patient's appointments with slot, symptom form, and visit note. |

### Appointment Endpoints

All appointment endpoints require login. Endpoint-specific roles are listed below.

| Method | Endpoint | Role | Body | Description |
| --- | --- | --- | --- | --- |
| POST | `/appointments` | `patient` | `{ "slotId", "rawSymptoms", "durationDays?", "severity?" }` | Books a slot atomically, stores symptoms, generates pre-visit AI summary, sends emails, and creates Calendar events when linked. |
| POST | `/appointments/:id/reschedule` | Owner patient, assigned doctor, or admin | `{ "newSlotId" }` | Moves an active appointment to another open slot for the same doctor. |
| POST | `/appointments/:id/cancel` | Owner patient, assigned doctor, or admin | `{ "reason?" }` | Cancels an appointment, frees the slot, deletes Calendar events, and emails both parties. |
| GET | `/appointments/:id` | Any logged-in user | None | Returns appointment details with populated patient, doctor, slot, symptom form, and visit note. |

Example booking body:

```json
{
  "slotId": "66b1f4f7c1c2b9e2a1234567",
  "rawSymptoms": "Fever, sore throat, body ache for two days",
  "durationDays": 2,
  "severity": "moderate"
}
```

Slot booking uses atomic MongoDB updates in `slotService.holdSlot()` and `slotService.confirmSlot()` to prevent double booking.

### Doctor Endpoints

All doctor endpoints require role `doctor`.

| Method | Endpoint | Body | Description |
| --- | --- | --- | --- |
| GET | `/doctor/profile` | None | Returns the logged-in doctor's profile. |
| GET | `/doctor/appointments` | None | Lists the doctor's appointments with patient, slot, symptom form, and visit note. |
| POST | `/doctor/appointments/:id/notes` | `{ "clinicalNotes", "diagnosis?", "prescription?", "followUpDate?" }` | Creates visit notes, generates patient-friendly AI summary, marks appointment completed, schedules medication reminders, and emails summary. |

Example visit-note body:

```json
{
  "clinicalNotes": "Patient has viral upper respiratory symptoms. Hydration advised.",
  "diagnosis": "Viral fever",
  "followUpDate": "2026-07-10T09:00:00.000Z",
  "prescription": [
    {
      "medicine": "Paracetamol",
      "dosage": "500mg",
      "frequencyPerDay": 3,
      "durationDays": 3,
      "instructions": "After food"
    }
  ]
}
```

## Database Schema Definition

MongoDB is accessed through Mongoose models in `backend/models`.

### User

Collection: `users`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `name` | String | Required, trimmed |
| `email` | String | Required, unique, lowercase, trimmed |
| `password` | String | Required, min length 6, bcrypt hashed, excluded by default |
| `role` | String | Required enum: `patient`, `doctor`, `admin` |
| `phone` | String | Optional, trimmed |
| `isActive` | Boolean | Defaults to `true` |
| `googleTokens.access_token` | String | Stored after Google OAuth |
| `googleTokens.refresh_token` | String | Stored after Google OAuth |
| `googleTokens.scope` | String | OAuth scope |
| `googleTokens.token_type` | String | OAuth token type |
| `googleTokens.expiry_date` | Number | Token expiration timestamp |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

### DoctorProfile

Collection: `doctorprofiles`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `user` | ObjectId ref `User` | Required, unique |
| `specialisation` | String | Required, indexed |
| `slotDurationMinutes` | Number | Required, default `30` |
| `workingHours[]` | Array | `{ day: 0-6, start: "HH:mm", end: "HH:mm" }` |
| `leaveDays[]` | Date[] | Full calendar dates unavailable |
| `bio` | String | Defaults to empty string |
| `createdBy` | ObjectId ref `User` | Admin who created the profile |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

### Slot

Collection: `slots`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `doctor` | ObjectId ref `DoctorProfile` | Required |
| `startTime` | Date | Required |
| `endTime` | Date | Required |
| `status` | String | Enum: `open`, `held`, `booked`, `blocked`; default `open` |
| `heldBy` | ObjectId ref `User` | Patient holding the slot |
| `holdExpiresAt` | Date | Hold expiry timestamp |
| `appointment` | ObjectId ref `Appointment` | Linked appointment |
| `blockedReason` | String | Example: `doctor_leave` |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

Indexes:

- Unique `{ doctor: 1, startTime: 1 }`
- Query helper `{ doctor: 1, status: 1, startTime: 1 }`

### Appointment

Collection: `appointments`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `patient` | ObjectId ref `User` | Required |
| `doctor` | ObjectId ref `DoctorProfile` | Required |
| `slot` | ObjectId ref `Slot` | Required, unique |
| `status` | String | Enum: `pending_symptoms`, `confirmed`, `cancelled`, `completed`, `no_show`; default `pending_symptoms` |
| `symptomForm` | ObjectId ref `SymptomForm` | Optional |
| `visitNote` | ObjectId ref `VisitNote` | Optional |
| `cancellation.cancelledBy` | String | Enum: `patient`, `doctor`, `admin`, `system` |
| `cancellation.reason` | String | Optional |
| `cancellation.cancelledAt` | Date | Optional |
| `calendarEvents.patientEventId` | String | Google Calendar event id |
| `calendarEvents.doctorEventId` | String | Google Calendar event id |
| `reminders.appointmentReminderSent` | Boolean | Defaults to `false` |
| `reminders.medicationReminderJobsCreated` | Boolean | Defaults to `false` |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

Indexes:

- `{ patient: 1, createdAt: -1 }`
- `{ doctor: 1, createdAt: -1 }`

### SymptomForm

Collection: `symptomforms`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `appointment` | ObjectId ref `Appointment` | Required, unique |
| `patient` | ObjectId ref `User` | Required |
| `rawSymptoms` | String | Required |
| `durationDays` | Number | Optional |
| `severity` | String | Enum: `mild`, `moderate`, `severe` |
| `aiSummary.urgencyLevel` | String | Enum: `Low`, `Medium`, `High` |
| `aiSummary.chiefComplaint` | String | Generated by LLM |
| `aiSummary.suggestedQuestions[]` | String[] | Max three used by service |
| `aiSummary.generatedAt` | Date | Set on success |
| `aiSummary.status` | String | Enum: `pending`, `success`, `failed`; default `pending` |
| `aiSummary.error` | String | Failure reason |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

### VisitNote

Collection: `visitnotes`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `appointment` | ObjectId ref `Appointment` | Required, unique |
| `doctor` | ObjectId ref `DoctorProfile` | Required |
| `clinicalNotes` | String | Required |
| `diagnosis` | String | Defaults to empty string |
| `prescription[]` | Array | Medication items |
| `prescription[].medicine` | String | Required |
| `prescription[].dosage` | String | Required |
| `prescription[].frequencyPerDay` | Number | Required |
| `prescription[].durationDays` | Number | Required |
| `prescription[].instructions` | String | Optional |
| `followUpDate` | Date | Optional |
| `aiPatientSummary.summaryText` | String | Generated by LLM |
| `aiPatientSummary.medicationSchedule` | String | Generated by LLM |
| `aiPatientSummary.followUpSteps` | String | Generated by LLM |
| `aiPatientSummary.generatedAt` | Date | Set on success |
| `aiPatientSummary.status` | String | Enum: `pending`, `success`, `failed`; default `pending` |
| `aiPatientSummary.error` | String | Failure reason |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

### MedicationReminder

Collection: `medicationreminders`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `appointment` | ObjectId ref `Appointment` | Required |
| `patient` | ObjectId ref `User` | Required |
| `medicine` | String | Required |
| `dosage` | String | Required |
| `instructions` | String | Optional |
| `scheduledFor` | Date | Required |
| `status` | String | Enum: `scheduled`, `sent`, `failed`, `cancelled`; default `scheduled` |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

Index:

- `{ status: 1, scheduledFor: 1 }`

### EmailLog

Collection: `emaillogs`

| Field | Type | Constraints/Notes |
| --- | --- | --- |
| `to` | String | Required |
| `subject` | String | Required |
| `template` | String | Required, such as `booking_confirmation` |
| `payload` | Mixed | Template data |
| `relatedAppointment` | ObjectId ref `Appointment` | Optional |
| `status` | String | Enum: `pending`, `sent`, `failed`, `abandoned`; default `pending` |
| `attempts` | Number | Defaults to `0` |
| `lastError` | String | Last send failure |
| `lastAttemptAt` | Date | Last attempt timestamp |
| `sentAt` | Date | Send completion timestamp |
| `createdAt`, `updatedAt` | Date | Automatic timestamps |

Index:

- `{ status: 1, createdAt: 1 }`

## Exact LLM Prompts Utilized

The LLM client is implemented in `backend/services/llmService.js`.

System message used for every LLM request:

```text
You are a clinical assistant. Always respond with ONLY valid JSON, no markdown fences, no preamble.
```

Pre-visit symptom summary prompt:

```text
Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: <symptoms>

Return ONLY JSON with keys: urgencyLevel, chiefComplaint, suggestedQuestions.
```

Post-visit patient summary prompt:

```text
Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: <notes>

Prescription: <medicine dosage, frequencyPerDay>x/day for <durationDays> days (<instructions>); ...
Return ONLY JSON with keys: summaryText, medicationSchedule, followUpSteps.
```

LLM settings:

- SDK: `openai`
- Model: `LLM_MODEL` env var or `gpt-4o-mini`
- Temperature: `0.2`
- API key: `LLM_API_KEY`
- Optional compatible endpoint: `LLM_BASE_URL`

If the LLM call fails or returns malformed JSON, the app stores a `failed` status and continues the appointment/visit workflow.

## Google Calendar API Setup

The app uses OAuth 2.0 per user and the Calendar Events scope:

```text
https://www.googleapis.com/auth/calendar.events
```

Setup steps:

1. Go to the Google Cloud Console.
2. Create or select a Google Cloud project.
3. Open **APIs & Services > Library**.
4. Enable **Google Calendar API**.
5. Open **APIs & Services > OAuth consent screen**.
6. Configure the consent screen:
   - User type: usually **External** for test accounts outside your organization.
   - App name: your clinic/app name.
   - User support email: your email.
   - Developer contact email: your email.
7. Add test users while the app is in testing mode.
8. Open **APIs & Services > Credentials**.
9. Create **OAuth client ID** credentials.
10. Choose application type **Web application**.
11. Add an authorized redirect URI:

    ```text
    http://localhost:5000/api/auth/google/callback
    ```

12. Copy the client id and client secret into `backend/.env`:

    ```env
    GOOGLE_CLIENT_ID=...
    GOOGLE_CLIENT_SECRET=...
    GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
    ```

13. Start the backend and frontend.
14. Log in as a patient or doctor.
15. Call `GET /api/auth/google` with the user's bearer token.
16. Open the returned `url` in a browser and approve access.
17. Google redirects to `/api/auth/google/callback`; the backend stores OAuth tokens on the `User.googleTokens` field.
18. Future appointment booking, rescheduling, cancellation, and doctor-leave flows create, update, or delete Calendar events when the relevant users have linked Google Calendar.

For deployed environments, add the production callback URL to Google Cloud credentials and set `GOOGLE_REDIRECT_URI` to that deployed URL.

## Background Jobs

The backend starts two cron jobs when `server.js` runs:

- `reminderJob`: releases expired slot holds and sends scheduled appointment/medication reminders. Schedule defaults to `*/15 * * * *`.
- `emailRetryJob`: retries failed email logs until `MAX_EMAIL_RETRIES`. Schedule defaults to `*/10 * * * *`.

## Final Submission Checklist

1. Remove `backend/node_modules/` and `frontend/node_modules/`.
2. Do not include `frontend/dist/`, `.next/`, `build/`, `coverage/`, `.vite/`, `.vscode/`, or `.idea/`.
3. Do not include `.env` files or real secrets.
4. Keep `backend/package-lock.json` and `frontend/package-lock.json`.
5. Run a syntax check or smoke test before submission:

   ```bash
   node --check backend/server.js
   node --check backend/routes/authRoutes.js
   node --check backend/routes/adminRoutes.js
   node --check backend/routes/doctorRoutes.js
   node --check backend/routes/appointmentRoutes.js
   node --check backend/services/llmService.js
   npm --prefix frontend run build
   ```
