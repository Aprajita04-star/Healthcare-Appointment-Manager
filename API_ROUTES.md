# API Routes & Architecture Documentation

## Overview

The backend is organized into **role-based routes** with centralized authentication and error handling. All endpoints return JSON.

---

## Authentication

### JWT Token

All protected endpoints require a `Bearer` token in the `Authorization` header:
```
Authorization: Bearer <jwt_token>
```

**Token payload:**
```json
{
  "id": "user_mongo_id",
  "role": "patient" | "doctor" | "admin",
  "iat": 1234567890,
  "exp": 1234654290
}
```

### Middleware

- **`protect`** — Validates JWT token and loads user into `req.user`
- **`requireRole(...roles)`** — Ensures user has one of the specified roles

---

## Route Structure

```
backend/
├── routes/
│   ├── authRoutes.js           # Register, Login, Google OAuth, /me
│   ├── adminRoutes.js          # Create doctor/admin, manage users
│   ├── doctorRoutes.js         # Doctor profile, working hours, view schedule
│   ├── patientRoutes.js        # Patient view appointments, cancel booking
│   └── appointmentRoutes.js    # Slot availability, hold, book, symptom form, visit note
├── services/
│   ├── slotService.js          # Slot state machine (open → held → booked)
│   ├── calendarService.js      # Google Calendar API integration
│   ├── emailService.js         # Email sending via Nodemailer
│   └── llmService.js           # LLM prompt engineering for summaries
├── middleware/
│   ├── auth.js                 # JWT & role validation
│   └── errorHandler.js         # Global error handler
└── jobs/
    ├── reminderJob.js          # Appointment & medication reminders
    └── emailRetryJob.js        # Email retry queue
```

---

## Endpoints by Role

### 1. Authentication (`/api/auth`)

#### **POST /register**
Register a new **patient** account (public).

**Request:**
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "SecurePassword123",
  "phone": "+1234567890" // optional
}
```

**Response (201):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "_id": "507f1f77bcf86cd799439011",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "patient",
    "phone": "+1234567890",
    "isActive": true,
    "createdAt": "2026-07-03T10:00:00Z"
  }
}
```

**Errors:**
- `400` — Missing required fields
- `409` — Email already registered

---

#### **POST /login**
Login and receive JWT token.

**Request:**
```json
{
  "email": "john@example.com",
  "password": "SecurePassword123"
}
```

**Response (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": { /* user object */ }
}
```

**Errors:**
- `401` — Invalid email or password

---

#### **GET /me**
Get authenticated user's profile.

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "user": { /* user object */ }
}
```

**Errors:**
- `401` — Not authorized (invalid/missing token)

---

#### **GET /google**
Get Google OAuth authorization URL (for linking calendar).

**Headers:** `Authorization: Bearer <token>`

**Response (200):**
```json
{
  "url": "https://accounts.google.com/o/oauth2/v2/auth?..."
}
```

---

#### **GET /google/callback**
Google OAuth callback (user is redirected here by Google).

**Query params:** `code`, `state`

**Redirects:** Back to frontend (`CLIENT_URL`) with token set in localStorage

---

### 2. Admin Routes (`/api/admin`)

**Protected:** `requireRole("admin")`

#### **POST /create-doctor**
Create a new doctor account and profile.

**Request:**
```json
{
  "name": "Dr. Alice Smith",
  "email": "dr.alice@clinic.com",
  "password": "DoctorPassword123",
  "phone": "+1234567890",
  "specialisation": "Cardiology",
  "slotDurationMinutes": 30,
  "workingHours": [
    { "day": 1, "start": "09:00", "end": "17:00" },
    { "day": 2, "start": "09:00", "end": "17:00" },
    // ... Mon-Fri
  ]
}
```

**Response (201):**
```json
{
  "user": { /* doctor user */ },
  "profile": { /* DoctorProfile */ }
}
```

---

#### **POST /create-admin**
Create another admin account.

**Request:**
```json
{
  "name": "Admin User",
  "email": "admin2@clinic.com",
  "password": "AdminPassword123"
}
```

---

#### **GET /users**
List all users (pagination optional).

**Query params:** `page=1`, `limit=20`

**Response (200):**
```json
{
  "users": [ /* array of user objects */ ],
  "total": 42,
  "page": 1,
  "limit": 20
}
```

---

#### **PATCH /users/:userId/deactivate**
Deactivate a user (soft delete).

**Response (200):**
```json
{
  "user": { "isActive": false, /* ... */ }
}
```

---

#### **DELETE /users/:userId**
Hard delete a user (admin override).

**Response (200):**
```json
{
  "message": "User deleted"
}
```

---

#### **POST /generate-slots**
Generate appointment slots for a doctor (usually done after creating doctor profile).

**Request:**
```json
{
  "doctorId": "507f1f77bcf86cd799439011",
  "daysAhead": 30 // optional, default 30
}
```

**Response (201):**
```json
{
  "message": "120 slots created",
  "count": 120
}
```

---

### 3. Doctor Routes (`/api/doctor`)

**Protected:** `requireRole("doctor")`

#### **GET /me**
Get authenticated doctor's profile.

**Response (200):**
```json
{
  "profile": {
    "_id": "507f1f77bcf86cd799439011",
    "user": "507f1f77bcf86cd799439012",
    "specialisation": "Cardiology",
    "slotDurationMinutes": 30,
    "workingHours": [ /* ... */ ],
    "leaveDays": [],
    "bio": "Expert cardiologist with 10 years of experience"
  }
}
```

---

#### **PATCH /me**
Update doctor profile.

**Request:**
```json
{
  "bio": "Updated bio",
  "workingHours": [ /* updated hours */ ],
  "leaveDays": ["2026-07-15", "2026-07-20"]
}
```

---

#### **GET /appointments**
Get all appointments for this doctor.

**Query params:** `status=confirmed`, `page=1`, `limit=20`

**Response (200):**
```json
{
  "appointments": [
    {
      "_id": "...",
      "patient": { "name": "John Doe", ... },
      "slot": { "startTime": "2026-07-10T14:00:00Z", ... },
      "status": "confirmed",
      "symptomForm": { "rawSymptoms": "...", "aiSummary": { ... } },
      "visitNote": null,
      ...
    }
  ],
  "total": 5
}
```

---

#### **PATCH /appointments/:appointmentId/confirm**
Confirm an appointment (changes status to "confirmed").

**Request:** (empty body)

**Response (200):**
```json
{
  "appointment": { /* updated appointment */ }
}
```

---

#### **POST /appointments/:appointmentId/visit-note**
Create a visit note (post-visit documentation).

**Request:**
```json
{
  "clinicalNotes": "Patient presents with acute chest pain...",
  "diagnosis": "Angina",
  "prescription": [
    {
      "medicine": "Aspirin",
      "dosage": "500mg",
      "frequencyPerDay": 2,
      "durationDays": 7,
      "instructions": "after food"
    }
  ],
  "followUpDate": "2026-07-20T10:00:00Z"
}
```

**Response (201):**
```json
{
  "visitNote": {
    "_id": "...",
    "appointment": "...",
    "clinicalNotes": "...",
    "diagnosis": "...",
    "prescription": [ /* ... */ ],
    "aiPatientSummary": {
      "status": "pending",  // LLM job will update this
      ...
    }
  }
}
```

---

#### **PUT /appointments/:appointmentId/cancel**
Cancel an appointment.

**Request:**
```json
{
  "reason": "Emergency at the clinic"
}
```

**Response (200):**
```json
{
  "appointment": { /* updated with cancellation details */ }
}
```

---

### 4. Patient Routes (`/api/patient`)

**Protected:** `requireRole("patient")`

#### **GET /appointments**
Get all appointments for this patient.

**Query params:** `status=confirmed`, `page=1`, `limit=20`

**Response (200):**
```json
{
  "appointments": [ /* similar to doctor view */ ],
  "total": 3
}
```

---

#### **PUT /appointments/:appointmentId/cancel**
Cancel an appointment.

**Request:**
```json
{
  "reason": "Can't make it, family emergency"
}
```

---

#### **GET /available-doctors**
List all doctors (searchable by specialization).

**Query params:** `specialisation=Cardiology`

**Response (200):**
```json
{
  "doctors": [
    {
      "_id": "...",
      "specialisation": "Cardiology",
      "bio": "...",
      "user": { "name": "Dr. Alice Smith", ... }
    }
  ]
}
```

---

### 5. Appointment Routes (`/api/appointments`)

#### **GET /doctors/:doctorId/available-slots**
Get available slots for a doctor.

**Query params:** `date=2026-07-10` (optional, defaults to today)

**Response (200):**
```json
{
  "slots": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "startTime": "2026-07-10T09:00:00Z",
      "endTime": "2026-07-10T09:30:00Z",
      "status": "open"
    }
  ],
  "doctor": { /* doctor profile */ }
}
```

---

#### **POST /hold-slot**
Hold a slot (5-10 min reservation for completing booking).

**Protected:** `protect` (patient or doctor)

**Request:**
```json
{
  "slotId": "507f1f77bcf86cd799439011"
}
```

**Response (200):**
```json
{
  "slot": {
    "_id": "507f1f77bcf86cd799439011",
    "status": "held",
    "heldBy": "507f1f77bcf86cd799439012",
    "holdExpiresAt": "2026-07-03T08:45:00Z"
  }
}
```

---

#### **POST /book**
Create appointment from a held slot.

**Protected:** `protect` (patient)

**Request:**
```json
{
  "slotId": "507f1f77bcf86cd799439011",
  "doctorId": "507f1f77bcf86cd799439012"
}
```

**Response (201):**
```json
{
  "appointment": {
    "_id": "...",
    "patient": "...",
    "doctor": "...",
    "slot": "...",
    "status": "pending_symptoms",
    "symptomForm": null,
    "visitNote": null,
    "createdAt": "2026-07-03T08:35:00Z"
  }
}
```

---

#### **POST /appointments/:appointmentId/symptom-form**
Submit pre-visit symptom form (triggers LLM analysis).

**Protected:** `protect` (patient)

**Request:**
```json
{
  "rawSymptoms": "fever, cough, sore throat for 3 days",
  "durationDays": 3,
  "severity": "moderate"
}
```

**Response (201):**
```json
{
  "symptomForm": {
    "_id": "...",
    "appointment": "...",
    "rawSymptoms": "fever, cough, sore throat for 3 days",
    "severity": "moderate",
    "aiSummary": {
      "status": "pending",  // LLM processes asynchronously
      "urgencyLevel": null,
      "chiefComplaint": null,
      "suggestedQuestions": []
    }
  }
}
```

Note: The AI summary is generated asynchronously. Poll the endpoint or check the appointment details to see when it completes.

---

#### **GET /appointments/:appointmentId**
Get full appointment details (including symptom form & visit note).

**Response (200):**
```json
{
  "appointment": {
    "_id": "...",
    "patient": { /* full user object */ },
    "doctor": { /* full DoctorProfile */ },
    "slot": { /* full Slot */ },
    "symptomForm": {
      /* SymptomForm with populated aiSummary */
    },
    "visitNote": {
      /* VisitNote with populated aiPatientSummary, if exists */
    },
    "status": "confirmed",
    "createdAt": "...",
    "updatedAt": "..."
  }
}
```

---

#### **GET /appointments/:appointmentId/visit-note**
Get formatted visit note (for patient viewing).

**Response (200):**
```json
{
  "visitNote": {
    "clinicalNotes": "...",
    "diagnosis": "...",
    "prescription": [ /* ... */ ],
    "aiPatientSummary": {
      "summaryText": "Your visit summary...",
      "medicationSchedule": "Take Aspirin 500mg twice daily...",
      "followUpSteps": "Return in 1 week for follow-up..."
    }
  }
}
```

---

## Error Responses

All errors follow a standard format:

```json
{
  "message": "Error description",
  "statusCode": 400,
  "timestamp": "2026-07-03T08:35:00Z"
}
```

### Common HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request (validation error) |
| 401 | Unauthorized (missing/invalid token) |
| 403 | Forbidden (insufficient role) |
| 404 | Not Found |
| 409 | Conflict (email already exists, slot unavailable) |
| 500 | Server Error |

---

## Background Jobs

### Reminder Job (`/jobs/reminderJob.js`)

Runs every 15 minutes (configurable via `REMINDER_CRON`):

1. **Appointment reminders**: Finds appointments 24 hours away → sends reminder email
2. **Medication reminders**: Finds scheduled MedicationReminder tasks → sends email
3. **Updates statuses**: Marks reminders as "sent" or "failed"

### Email Retry Job (`/jobs/emailRetryJob.js`)

Runs every 10 minutes (configurable via `EMAIL_RETRY_CRON`):

1. Finds EmailLog entries with `status: "pending"` or `"failed"`
2. Attempts to resend via Nodemailer
3. Increments `attempts` counter
4. Marks as:
   - `"sent"` on success
   - `"abandoned"` if `attempts >= MAX_EMAIL_RETRIES`

---

## Services

### `slotService.js`

Implements the **slot state machine**:
- `holdSlot(slotId, userId)` — Atomically transitions slot from "open" → "held"
- `releaseHold(slotId)` — Reverts slot from "held" → "open" if expired
- `bookSlot(slotId, appointmentId)` — Transitions "held" → "booked"
- `blockSlot(slotId, reason)` — Marks slot as "blocked" (doctor leave)

All operations use MongoDB's `findOneAndUpdate()` for atomicity.

### `llmService.js`

Generates AI summaries:
- `generateSymptomSummary(symptoms)` — Pre-visit urgency + chief complaint
- `generatePatientSummary(visitNote)` — Post-visit friendly summary

Handles:
- LLM API calls (OpenAI-compatible)
- Error recovery & retry logic
- Async job updates

### `emailService.js`

Sends emails via Nodemailer:
- `sendBookingConfirmation(appointment)` — New appointment email
- `sendReminder(appointment)` — 24-hour reminder
- `sendVisitSummary(appointment)` — Post-visit summary
- `sendMedicationReminder(medication)` — Medication schedule reminder

All sends are logged to EmailLog collection for retry tracking.

### `calendarService.js`

Integrates Google Calendar API:
- `getAuthUrl(userId)` — Generates OAuth consent URL
- `exchangeCodeForTokens(code)` — Exchanges auth code for access/refresh tokens
- `createCalendarEvent(user, appointment)` — Creates event on user's calendar
- `deleteCalendarEvent(user, eventId)` — Removes event if appointment cancelled

---

## Authentication Flow

### Registration
1. User submits email + password
2. Backend validates, hashes password (bcryptjs), creates User with `role: "patient"`
3. JWT token issued
4. Frontend stores token in localStorage
5. Subsequent requests include token in `Authorization: Bearer <token>`

### Login
1. User submits email + password
2. Backend verifies password with bcryptjs
3. JWT token issued
4. Same flow as registration

### Role-Based Access
- **Patients**: Can view own appointments, book slots, fill symptom forms
- **Doctors**: Can view assigned appointments, confirm bookings, create visit notes
- **Admins**: Can create doctors/admins, deactivate users, manage slots

---

## CORS & Security

**CORS Origins:**
- Configured via `CLIENT_URL` environment variable
- Default: `http://localhost:5173` (Vite frontend)
- Production: Your deployed frontend domain

**Security Headers:**
- JWT tokens signed with `JWT_SECRET`
- Passwords hashed with bcryptjs (10 salt rounds)
- Sensitive fields (`password`, `googleTokens`) excluded from API responses
- Role-based middleware prevents unauthorized access

---

## Example Flow: Booking an Appointment

1. **Patient registers or logs in**
   ```
   POST /api/auth/register or /api/auth/login
   ```

2. **Patient views available doctors**
   ```
   GET /api/patient/available-doctors?specialisation=Cardiology
   ```

3. **Patient views doctor's available slots**
   ```
   GET /api/appointments/doctors/:doctorId/available-slots
   ```

4. **Patient holds a slot (5-10 min reservation)**
   ```
   POST /api/appointments/hold-slot
   { "slotId": "..." }
   ```

5. **Patient books the appointment**
   ```
   POST /api/appointments/book
   { "slotId": "...", "doctorId": "..." }
   ```

6. **Patient fills pre-visit symptom form**
   ```
   POST /api/appointments/:appointmentId/symptom-form
   { "rawSymptoms": "...", "durationDays": 3, "severity": "moderate" }
   ```
   - Triggers async LLM analysis → generates urgency level + suggested questions

7. **Doctor reviews appointment + AI summary**
   ```
   GET /api/doctor/appointments
   GET /api/appointments/:appointmentId
   ```

8. **Doctor confirms appointment**
   ```
   PATCH /api/doctor/appointments/:appointmentId/confirm
   ```

9. **After visit, doctor creates clinical notes**
   ```
   POST /api/doctor/appointments/:appointmentId/visit-note
   { "clinicalNotes": "...", "diagnosis": "...", "prescription": [...] }
   ```
   - Triggers async LLM analysis → generates patient-friendly summary

10. **Background jobs run:**
    - Reminder job sends appointment reminders 24h before
    - Reminder job creates medication reminders based on prescription
    - Email retry job ensures all emails are delivered

11. **Patient receives visit summary**
    ```
    GET /api/appointments/:appointmentId/visit-note
    ```
    - Includes LLM-generated summary + medication schedule

---

## Testing

### Using cURL or Postman

**Register:**
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "SecurePassword123"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "SecurePassword123"
  }'
```

**Protected request (with token):**
```bash
curl -X GET http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <jwt_token>"
```

---

## Summary

This API provides:
- ✅ JWT authentication with role-based access control
- ✅ Appointment booking with concurrency-safe slot management
- ✅ Pre-visit symptom analysis with LLM integration
- ✅ Post-visit clinical notes & patient summaries
- ✅ Email notifications with retry logic
- ✅ Google Calendar integration
- ✅ Background jobs for reminders & email delivery
- ✅ Comprehensive error handling & validation
