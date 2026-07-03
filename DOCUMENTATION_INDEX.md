# Healthcare Appointment Manager — Documentation Index

Your project is **fully initialized** with comprehensive documentation. Use this index to find what you need.

---

## 📋 Quick Navigation

### For Getting Started
- **New to the project?** → Start with [SETUP.md](SETUP.md)
- **Need to verify everything is set up?** → Check [INITIALIZATION_CHECKLIST.md](INITIALIZATION_CHECKLIST.md)
- **Running the app?** → See [Quick Start](#quick-start) below

### For Development
- **Building features?** → Read [API_ROUTES.md](API_ROUTES.md)
- **Database queries?** → See [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md)
- **Understanding architecture?** → Read [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md)
- **Backend routes?** → Explore [API_ROUTES.md](API_ROUTES.md#endpoints-by-role)

### For Deployment
- **Ready to deploy?** → See [SETUP.md#deployment-notes](SETUP.md#deployment-notes)
- **Environment variables?** → Check `.env.example` files
- **Production setup?** → Reference [SETUP.md#deployment-notes](SETUP.md#deployment-notes)

---

## 📚 Documentation Files

### 1. **README.md**
**What it is:** Project overview and tech stack summary  
**When to use:** Introducing the project to team members  
**Key sections:** Tech stack, brief setup, Google Calendar instructions

---

### 2. **SETUP.md** ⭐ START HERE
**What it is:** Complete step-by-step setup & configuration guide  
**When to use:** First time setting up the project, fresh installation  
**Key sections:**
- Prerequisites (Node, MongoDB, Git)
- Environment variables (MongoDB, JWT, LLM, Email, Google Calendar)
- Starting the application
- Testing workflows
- Troubleshooting
- File structure reference

**Time estimate:** 30-45 minutes for complete setup

---

### 3. **SCHEMA_DOCUMENTATION.md**
**What it is:** Complete database schema reference  
**When to use:** Understanding data model, writing queries, designing new features  
**Key sections:**
- All 8 Mongoose schemas with full definitions
- Entity relationship diagram (ERD)
- Cardinalities (1:1, 1:M relationships)
- Indexes & performance tips
- Validation rules
- Concurrency & atomicity
- Background job scheduling
- Security considerations
- Example workflows

**Key Models:**
- `User` — Authentication & roles
- `DoctorProfile` — Doctor settings & availability
- `Appointment` — Booking lifecycle
- `Slot` — Time slots (concurrency-safe)
- `SymptomForm` — Pre-visit data + LLM analysis
- `VisitNote` — Post-visit clinical notes
- `EmailLog` — Email tracking with retry
- `MedicationReminder` — Scheduled reminders

---

### 4. **API_ROUTES.md**
**What it is:** Complete API endpoint reference  
**When to use:** Building features, testing endpoints, integrating frontend  
**Key sections:**
- All 25+ endpoints documented with examples
- Authentication & middleware
- Role-based routes (Admin, Doctor, Patient)
- Request/response formats
- Error codes & handling
- Example workflows (full appointment booking flow)
- Service layer documentation
- Testing with cURL and Postman

**Endpoint Categories:**
- `/api/auth` — Registration, login, Google OAuth
- `/api/admin` — User management, slot generation
- `/api/doctor` — Doctor profile, appointments, visit notes
- `/api/patient` — Appointment browsing, booking
- `/api/appointments` — Slots, booking, medical data

---

### 5. **SYSTEM_DESIGN.md**
**What it is:** Architecture & design decision documentation  
**When to use:** Understanding why the system works this way, optimizations  
**Key sections:**
- System architecture
- Concurrency & double-booking prevention
- Slot hold mechanism
- Email & notification system
- LLM integration
- Google Calendar sync
- Background job architecture

---

### 6. **INITIALIZATION_CHECKLIST.md**
**What it is:** Comprehensive verification checklist  
**When to use:** Verifying complete setup, ensuring nothing is missed  
**Key sections:**
- Database schema verification
- Routes & controllers verification
- Middleware verification
- Services & business logic verification
- Configuration files verification
- Frontend structure verification
- Documentation verification
- Security verification
- Optional enhancements

---

### 7. **.env.example** (Backend & Frontend)
**Backend (.env.example):**
```bash
# Database: MongoDB
# Auth: JWT
# LLM: OpenAI/Anthropic/Ollama
# Email: SMTP (SendGrid/Gmail/Mailgun)
# Calendar: Google OAuth
# Jobs: Cron schedules
```

**Frontend (.env.example):**
```bash
# API URL
# App name
# Debug mode
```

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment
```bash
# Backend
cd backend
cp .env.example .env
# Edit .env with your values (see SETUP.md for detailed instructions)

# Frontend
cd ../frontend
cp .env.example .env.local
# Update VITE_API_URL if needed
```

### 3. Start Servers

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```
Expected: `[server] listening on port 5000`

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```
Expected: `VITE v5.4.21  ready in 412 ms`

**Terminal 3 — Seed Data (Optional):**
```bash
cd backend
npm run seed
```
Expected: Demo admin, doctors, patients, and slots created

### 4. Access Application
```
http://localhost:5173
```

### 5. Test with Demo Accounts
```
Admin:    admin@clinic.com / Admin@123
Doctor:   dr.smith@clinic.com / Doctor@123
Patient:  patient@example.com / Patient@123
```

---

## 📊 Project Structure

```
healthcare-appointment-manager/
├── backend/                          # Node.js + Express API
│   ├── models/                       # Mongoose schemas (8 models)
│   ├── routes/                       # API endpoints (auth, admin, doctor, patient, appointments)
│   ├── services/                     # Business logic (slot, LLM, email, calendar)
│   ├── middleware/                   # Auth, error handling
│   ├── jobs/                         # Background jobs (reminders, email retries)
│   └── .env                          # Configuration (create from .env.example)
│
├── frontend/                         # React + Vite
│   ├── src/
│   │   ├── pages/                    # Login, Register, Dashboards
│   │   ├── components/               # Navbar, ProtectedRoute, StatusBadge
│   │   ├── context/                  # AuthContext (state management)
│   │   └── api/                      # Axios client setup
│   └── .env.local                    # Configuration (create from .env.example)
│
├── SETUP.md                          # Setup & quick start guide ⭐
├── SCHEMA_DOCUMENTATION.md           # Database schema reference
├── API_ROUTES.md                     # API endpoint documentation
├── SYSTEM_DESIGN.md                  # Architecture & design
├── INITIALIZATION_CHECKLIST.md       # Verification checklist
├── README.md                         # Project overview
└── DOCUMENTATION_INDEX.md            # This file
```

---

## 🔑 Key Features

| Feature | Documentation | File |
|---------|---|---|
| **Authentication & RBAC** | [API_ROUTES.md](API_ROUTES.md#authentication) | `routes/authRoutes.js` |
| **Appointment Booking** | [API_ROUTES.md](API_ROUTES.md#5-appointment-routes) | `routes/appointmentRoutes.js` |
| **Slot Management** | [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md#23-slot-schema) | `models/Slot.js` |
| **Pre-Visit Symptoms** | [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md#25-symptomform-schema) | `models/SymptomForm.js` |
| **LLM Integration** | [API_ROUTES.md](API_ROUTES.md#llmservicejs) | `services/llmService.js` |
| **Visit Notes & Prescriptions** | [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md#26-visitnote-schema) | `models/VisitNote.js` |
| **Email Notifications** | [API_ROUTES.md](API_ROUTES.md#emailservicejs) | `services/emailService.js` |
| **Google Calendar Sync** | [API_ROUTES.md](API_ROUTES.md#calendarservicejs) | `services/calendarService.js` |
| **Background Jobs** | [API_ROUTES.md](API_ROUTES.md#background-jobs) | `jobs/` |
| **Medication Reminders** | [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md#28-medicationreminder-schema) | `models/MedicationReminder.js` |

---

## ⚙️ Configuration Checklist

Use this when setting up `.env` files:

### Backend `.env`
- [ ] `MONGO_URI` — MongoDB connection (local or Atlas)
- [ ] `JWT_SECRET` — Random secret (use `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- [ ] `LLM_API_KEY` — OpenAI / Anthropic / Ollama
- [ ] `SMTP_*` — Email provider (SendGrid / Gmail / Mailgun)
- [ ] `GOOGLE_*` — Google OAuth credentials
- [ ] `CLIENT_URL` — Frontend URL (default: `http://localhost:5173`)

See [SETUP.md#step-2-set-up-environment-variables](SETUP.md#step-2-set-up-environment-variables) for detailed instructions.

### Frontend `.env.local`
- [ ] `VITE_API_URL` — Backend API URL (default: `http://localhost:5000/api`)

---

## 🧪 Testing

### Manual Testing Workflow

1. **Login as Admin** → Manage users
2. **Login as Doctor** → View appointments, confirm, create visit notes
3. **Login as Patient** → Book appointment, fill symptoms, view visit summary
4. **Check Logs** → EmailLog, MedicationReminder, job outputs

See [SETUP.md#step-5-test-the-application](SETUP.md#step-5-test-the-application) for detailed test scenarios.

### API Testing

Use Postman, Insomnia, or Thunder Client with examples from [API_ROUTES.md](API_ROUTES.md#testing).

---

## 🐛 Troubleshooting

| Problem | Solution |
|---------|----------|
| MongoDB connection fails | See [SETUP.md Troubleshooting](SETUP.md#troubleshooting) |
| Port already in use | Kill process: `lsof -ti:5000 \| xargs kill -9` |
| CORS errors | Check `VITE_API_URL` and `CLIENT_URL` match |
| Email not sending | Verify SMTP credentials in `.env` |
| LLM API errors | Check API key, rate limits, account balance |
| Google Calendar fails | Verify OAuth credentials and redirect URI |

Full troubleshooting guide: [SETUP.md#troubleshooting](SETUP.md#troubleshooting)

---

## 📖 Learning Path

### New to the Project?
1. Read [README.md](README.md) — Overview (5 min)
2. Follow [SETUP.md](SETUP.md) — Complete setup (45 min)
3. Test with demo accounts (15 min)
4. Read [INITIALIZATION_CHECKLIST.md](INITIALIZATION_CHECKLIST.md) — Verify (10 min)

### Want to Build Features?
1. Read [API_ROUTES.md](API_ROUTES.md) — Understand endpoints (30 min)
2. Read [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md) — Understand data (30 min)
3. Reference [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md) — Architecture (20 min)

### Need to Debug?
1. Check [API_ROUTES.md#error-responses](API_ROUTES.md#error-responses) — HTTP status codes
2. See [SCHEMA_DOCUMENTATION.md#7-concurrency--atomicity](SCHEMA_DOCUMENTATION.md#7-concurrency--atomicity) — Database issues
3. Review [SETUP.md#troubleshooting](SETUP.md#troubleshooting) — Common problems

---

## 🔗 External Resources

- **MongoDB Docs**: [mongodb.com/docs](https://mongodb.com/docs)
- **Express.js**: [expressjs.com](https://expressjs.com)
- **React Docs**: [react.dev](https://react.dev)
- **Vite**: [vitejs.dev](https://vitejs.dev)
- **JWT**: [jwt.io](https://jwt.io) (debugging)
- **Google Calendar API**: [developers.google.com/calendar](https://developers.google.com/calendar)
- **OpenAI API**: [platform.openai.com](https://platform.openai.com)

---

## ✅ What's Included

- ✅ Complete MERN stack (MongoDB, Express, React, Node.js)
- ✅ Role-based authentication (patient, doctor, admin)
- ✅ Appointment booking with concurrency-safe slots
- ✅ Pre-visit symptom forms with LLM analysis
- ✅ Post-visit clinical notes & AI patient summaries
- ✅ Email notifications with retry queue
- ✅ Google Calendar integration
- ✅ Background job scheduling
- ✅ Comprehensive documentation
- ✅ Demo data seeding
- ✅ Production-ready error handling
- ✅ All environment variables documented

---

## 📞 Next Steps

1. **Complete Setup** → Follow [SETUP.md](SETUP.md)
2. **Verify Installation** → Check [INITIALIZATION_CHECKLIST.md](INITIALIZATION_CHECKLIST.md)
3. **Understand Architecture** → Read [SYSTEM_DESIGN.md](SYSTEM_DESIGN.md)
4. **Build Features** → Reference [API_ROUTES.md](API_ROUTES.md) & [SCHEMA_DOCUMENTATION.md](SCHEMA_DOCUMENTATION.md)
5. **Deploy** → See deployment notes in [SETUP.md](SETUP.md#deployment-notes)

---

## 📝 Notes

- All documentation is **markdown** and can be read in any text editor
- Keep documentation updated as you modify the system
- Use this index as your go-to reference guide
- All `.env` files should be in `.gitignore` (never commit secrets)

---

**Last Updated:** 2026-07-03  
**Documentation Status:** ✅ Complete & Current

Happy coding! 🚀
