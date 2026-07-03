# 🚀 Quick Reference Card

Keep this handy while developing!

---

## ⚡ Quick Commands

### Start Servers
```bash
# Terminal 1 - Backend
cd backend && npm run dev

# Terminal 2 - Frontend  
cd frontend && npm run dev

# Terminal 3 - Seed (optional)
cd backend && npm run seed
```

### Access App
```
Frontend: http://localhost:5173
Backend:  http://localhost:5000
API Docs: See API_ROUTES.md
```

---

## 🔐 Demo Accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@clinic.com | Admin@123 |
| Doctor | dr.smith@clinic.com | Doctor@123 |
| Patient | patient@example.com | Patient@123 |

---

## 📚 Documentation Quick Links

| Need | File | Time |
|---|---|---|
| Getting started | [SETUP.md](SETUP.md) | 45 min |
| Navigation hub | [DOCUMENTATION_INDEX.md](DOCUMENTATION_INDEX.md) | 5 min |
| Database reference | [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md) | 45 min |
| API endpoints | [API_ROUTES.md](API_ROUTES.md) | 45 min |
| Architecture | [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) | 20 min |
| Verify setup | [INITIALIZATION_CHECKLIST.md](INITIALIZATION_CHECKLIST.md) | 15 min |
| Project overview | [SUMMARY_OF_INITIALIZATION.md](SUMMARY_OF_INITIALIZATION.md) | 10 min |

---

## 🗄️ Database

### Collections (Models)
```
User              → Authentication & RBAC
DoctorProfile     → Doctor settings
Appointment       → Booking lifecycle
Slot              → Time slots (concurrency-safe)
SymptomForm       → Pre-visit data + LLM analysis
VisitNote         → Post-visit clinical notes
EmailLog          → Email tracking + retries
MedicationReminder → Scheduled reminders
```

### Connect to MongoDB
```bash
# Local
mongosh
use healthcare_appointment_manager
db.users.find()

# Cloud (Atlas)
mongosh "mongodb+srv://username:password@cluster.mongodb.net/healthcare_appointment_manager"
```

---

## 🔗 API Routes (By Role)

### Authentication
```
POST   /api/auth/register     → Register patient
POST   /api/auth/login        → Login (get JWT)
GET    /api/auth/me           → Current user
GET    /api/auth/google       → Google OAuth URL
GET    /api/auth/google/callback → OAuth callback
```

### Admin (requireRole: "admin")
```
POST   /api/admin/create-doctor     → Create doctor + profile
POST   /api/admin/create-admin      → Create admin
GET    /api/admin/users             → List all users
PATCH  /api/admin/users/:id/deactivate
DELETE /api/admin/users/:id         → Hard delete
POST   /api/admin/generate-slots    → Generate slots
```

### Doctor (requireRole: "doctor")
```
GET    /api/doctor/me                           → Doctor profile
PATCH  /api/doctor/me                           → Update profile
GET    /api/doctor/appointments                 → View appointments
PATCH  /api/doctor/appointments/:id/confirm     → Confirm appointment
POST   /api/doctor/appointments/:id/visit-note  → Create visit note
PUT    /api/doctor/appointments/:id/cancel      → Cancel appointment
```

### Patient (requireRole: "patient")
```
GET    /api/patient/appointments       → View appointments
GET    /api/patient/available-doctors  → Search doctors
PUT    /api/patient/appointments/:id/cancel → Cancel
```

### Appointments
```
GET    /api/appointments/doctors/:id/available-slots
POST   /api/appointments/hold-slot
POST   /api/appointments/book
POST   /api/appointments/:id/symptom-form
GET    /api/appointments/:id
GET    /api/appointments/:id/visit-note
```

---

## 📋 Database Relationships

```
User (1) ←→ (1) DoctorProfile
            │
            ├─→ (M) Slot
                    │
                    ├─→ (1) Appointment ←─ User (patient)
                            │
                            ├─→ (1) SymptomForm
                            ├─→ (1) VisitNote
                            │       ├─→ (M) Prescription
                            │       └─→ (1) aiPatientSummary
                            │
                            ├─→ (M) EmailLog
                            └─→ (M) MedicationReminder
```

---

## 🔑 Environment Variables

### Backend `.env`
```bash
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Database
MONGO_URI=mongodb://localhost:27017/healthcare_appointment_manager

# Auth
JWT_SECRET=<random-secret>
JWT_EXPIRES_IN=7d

# LLM
LLM_API_KEY=sk-...
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1

# Email
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=SG....
EMAIL_FROM=noreply@clinic.com

# Google OAuth
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback

# Jobs
REMINDER_CRON=*/15 * * * *
EMAIL_RETRY_CRON=*/10 * * * *
MAX_EMAIL_RETRIES=5
```

### Frontend `.env.local`
```bash
VITE_API_URL=http://localhost:5000/api
VITE_APP_NAME=Clinic Care
VITE_DEBUG_MODE=true
```

---

## 🎯 Appointment Booking Flow

1. **Patient views available doctors**
   ```
   GET /api/patient/available-doctors?specialisation=Cardiology
   ```

2. **Patient views doctor's available slots**
   ```
   GET /api/appointments/doctors/:doctorId/available-slots
   ```

3. **Patient holds a slot**
   ```
   POST /api/appointments/hold-slot
   { "slotId": "..." }
   ```

4. **Patient books appointment**
   ```
   POST /api/appointments/book
   { "slotId": "...", "doctorId": "..." }
   ```

5. **Patient fills symptom form** (LLM analysis starts)
   ```
   POST /api/appointments/:id/symptom-form
   { "rawSymptoms": "...", "severity": "moderate", "durationDays": 3 }
   ```

6. **Doctor confirms appointment**
   ```
   PATCH /api/doctor/appointments/:id/confirm
   ```

7. **After visit: Doctor creates visit note** (LLM analysis starts)
   ```
   POST /api/doctor/appointments/:id/visit-note
   { "clinicalNotes": "...", "diagnosis": "...", "prescription": [...] }
   ```

8. **Patient receives visit summary**
   ```
   GET /api/appointments/:id/visit-note
   ```

---

## 🐛 Debug Checklist

| Issue | Check |
|---|---|
| Can't login | Verify user in MongoDB: `db.users.findOne({email: "..."})`  |
| No slots showing | Run `npm run seed` or `POST /admin/generate-slots` |
| CORS error | Check `VITE_API_URL` and `CLIENT_URL` in `.env` files |
| Email not sending | Check `SMTP_*` vars, check `db.emaillogs.find()` |
| LLM not working | Verify `LLM_API_KEY` is valid, check rate limits |
| Google Calendar fails | Verify OAuth credentials, check redirect URI |
| Slots double-booked | Check slot status: `db.slots.find({doctor: ...})` |

---

## 🔍 Common Queries

### MongoDB Queries
```javascript
// See all users
db.users.find()

// Find appointments for patient
db.appointments.find({patient: ObjectId("...")})

// Check slot statuses
db.slots.find({doctor: ObjectId("..."), status: "open"})

// Find failed emails
db.emaillogs.find({status: "failed"})

// Medication reminders to send
db.medicationreminders.find({status: "scheduled", scheduledFor: {$lte: new Date()}})
```

### cURL API Calls
```bash
# Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","email":"test@example.com","password":"Test@123"}'

# Login (get token)
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"Test@123"}'

# Protected request
curl -X GET http://localhost:5000/api/auth/me \
  -H "Authorization: Bearer <token>"
```

---

## 📊 Key Concepts

### Slot State Machine
```
[open] ──hold──> [held] ──book──> [booked] ──complete──> [completed]
  │                │                 │
  └─────block──────┴─────────────────┴──────────────> [blocked]

holdExpiresAt: If not booked within 5-10 min, reverts to [open]
```

### Concurrency Safety
```
Unique index on (doctor, startTime)
+ Atomic findOneAndUpdate() 
= No double-booking possible
```

### LLM Processing
```
1. Patient/Doctor submits data
2. Job added to queue (status: "pending")
3. Background job calls LLM API
4. Result saved (status: "success" or "failed")
5. Frontend polls or refreshes to see result
```

### Email Retry
```
1. Email created (status: "pending")
2. Sent immediately if possible
3. If fails → status: "failed"
4. Background job retries every 10 min
5. Max 5 retries → mark as "abandoned"
```

---

## 🎓 File Structure to Know

```
backend/
├── models/              8 schemas (User, DoctorProfile, etc.)
├── routes/              5 route modules
├── services/            4 business logic modules
│   ├── slotService.js         Concurrency-safe booking
│   ├── llmService.js          AI analysis
│   ├── emailService.js        SMTP notifications
│   └── calendarService.js     Google OAuth
├── middleware/          Auth & error handling
├── jobs/                Background job runners
└── server.js           Express app entrypoint

frontend/
├── src/pages/           6 page components
├── src/components/      3 reusable components
├── src/context/         Auth state management
├── src/api/             Axios client setup
└── vite.config.js       Bundler config
```

---

## 🚨 If Things Break

1. **Backend crashes** → Check `.env` exists, MongoDB running
2. **Frontend won't load** → Check `VITE_API_URL` in `.env.local`
3. **API returns 401** → Token expired, login again
4. **Port 5000 busy** → Kill: `lsof -ti:5000 | xargs kill -9`
5. **Can't find users** → Run `npm run seed` to populate DB

See [SETUP.md#troubleshooting](SETUP.md#troubleshooting) for full guide.

---

## 💡 Pro Tips

- ✅ Use VS Code REST Client extension to test API
- ✅ Use MongoDB Compass to visualize database
- ✅ Use Chrome DevTools to debug frontend
- ✅ Check `console.log` in both frontend & backend
- ✅ Use `db.collection.find().pretty()` for formatted MongoDB output
- ✅ Reload browser with `Ctrl+Shift+R` to clear cache
- ✅ Check browser console for CORS/API errors

---

## 📞 Need Help?

1. Check [DOCUMENTATION_INDEX.md](DOCUMENTATION_INDEX.md) — Navigation hub
2. See [SETUP.md#troubleshooting](SETUP.md#troubleshooting) — Common issues
3. Read [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md) — Database help
4. Review [API_ROUTES.md](API_ROUTES.md) — Endpoint reference

---

**Last Updated:** 2026-07-03

Print this card or bookmark it for easy reference while coding! 🎯
