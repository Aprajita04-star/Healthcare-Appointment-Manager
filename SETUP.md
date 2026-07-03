# Healthcare Appointment Manager — Setup & Quick Start Guide

This guide walks you through setting up the complete Healthcare Appointment Manager application locally for development.

---

## Prerequisites

Before you start, ensure you have installed:

- **Node.js 18+** — [nodejs.org](https://nodejs.org/)
- **MongoDB** — Either:
  - **Local**: [mongodb.com/try/download/community](https://www.mongodb.com/try/download/community)
  - **Cloud**: [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) (free tier available)
- **Git** — [git-scm.com](https://git-scm.com/)

### Optional but Recommended

- **Postman** or **Insomnia** — For API testing
- **VS Code** — With extensions:
  - REST Client (for `.http` files)
  - MongoDB for VS Code
  - Thunder Client (alternative to Postman)

---

## Step 1: Clone & Install Dependencies

```bash
# Clone the repository
git clone <your-repo-url>
cd healthcare-appointment-manager

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies (in another terminal)
cd ../frontend
npm install
```

---

## Step 2: Set Up Environment Variables

### Backend Configuration

```bash
cd backend
cp .env.example .env
```

Edit `backend/.env` and fill in the required values:

#### **Database (MongoDB)**

**Option A: Local MongoDB**
```bash
# Ensure MongoDB is running (check with: mongod)
MONGO_URI=mongodb://localhost:27017/healthcare_appointment_manager
```

**Option B: MongoDB Atlas (Cloud)**
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free account → Create a cluster
3. Click "Connect" → Select "Drivers" → Copy connection string
4. Paste into `.env`:
```
MONGO_URI=mongodb+srv://username:password@cluster.mongodb.net/healthcare_appointment_manager
```

#### **Authentication (JWT)**

Generate a secure secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output to `.env`:
```
JWT_SECRET=<paste-generated-secret-here>
JWT_EXPIRES_IN=7d
```

#### **Email (SMTP)**

Choose one provider:

**Option A: SendGrid (Recommended for testing)**
1. Sign up at [sendgrid.com](https://sendgrid.com/)
2. Create an API key in Settings → API Keys
3. Add to `.env`:
```
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=SG.your_sendgrid_api_key
EMAIL_FROM=noreply@example.com
```

**Option B: Gmail**
1. Enable 2-factor authentication
2. Generate app password: [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)
3. Add to `.env`:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=<16-character-app-password>
EMAIL_FROM=your-email@gmail.com
```

#### **LLM (Language Model)**

**Option A: OpenAI**
1. Create account at [platform.openai.com](https://platform.openai.com/)
2. Generate API key: [api keys page](https://platform.openai.com/api-keys)
3. Add to `.env`:
```
LLM_API_KEY=sk-your_openai_api_key
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1
```

**Option B: Local Ollama (Free, runs locally)**
1. Install [ollama.ai](https://ollama.ai/)
2. Pull a model: `ollama pull llama2`
3. Start Ollama: `ollama serve`
4. Add to `.env`:
```
LLM_API_KEY=not-needed-for-local
LLM_MODEL=llama2
LLM_BASE_URL=http://localhost:11434/v1
```

#### **Google Calendar (OAuth)**

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project (or select existing)
3. Enable **Google Calendar API**:
   - APIs & Services → Library
   - Search "Google Calendar API"
   - Click Enable
4. Create OAuth 2.0 credentials:
   - APIs & Services → Credentials
   - Create Credentials → OAuth 2.0 Client ID
   - Application type: Web application
   - Authorized redirect URIs: Add `http://localhost:5000/api/auth/google/callback`
   - Copy Client ID & Secret
5. Add to `.env`:
```
GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback
```

#### **Complete `.env` Example**

Your `backend/.env` should look like:

```bash
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

MONGO_URI=mongodb://localhost:27017/healthcare_appointment_manager
JWT_SECRET=your_secure_random_key_here
JWT_EXPIRES_IN=7d

LLM_API_KEY=sk-your_openai_api_key
LLM_MODEL=gpt-4o-mini
LLM_BASE_URL=https://api.openai.com/v1

SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=SG.your_sendgrid_api_key
EMAIL_FROM=noreply@clinic.com

GOOGLE_CLIENT_ID=your_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REDIRECT_URI=http://localhost:5000/api/auth/google/callback

REMINDER_CRON=*/15 * * * *
EMAIL_RETRY_CRON=*/10 * * * *
MAX_EMAIL_RETRIES=5
```

### Frontend Configuration

```bash
cd frontend
cp .env.example .env.local
```

Edit `frontend/.env.local`:

```bash
VITE_API_URL=http://localhost:5000/api
VITE_APP_NAME=Clinic Care
VITE_DEBUG_MODE=true
```

---

## Step 3: Start the Application

### Terminal 1 — Backend Server

```bash
cd backend
npm run dev
```

You should see:
```
[db] connected -> localhost/healthcare_appointment_manager
[server] listening on port 5000
[reminderJob] scheduled with cron "*/15 * * * *"
[emailRetryJob] scheduled with cron "*/10 * * * *"
```

### Terminal 2 — Frontend Server

```bash
cd frontend
npm run dev
```

You should see:
```
  VITE v5.4.21  ready in 412 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

### Terminal 3 (Optional) — Database Seeding

To populate demo accounts and sample data:

```bash
cd backend
npm run seed
```

This creates:
- **Admin**: `admin@clinic.com` / `Admin@123`
- **Doctor 1**: `dr.smith@clinic.com` / `Doctor@123`
- **Doctor 2**: `dr.johnson@clinic.com` / `Doctor@123`
- **Patient 1**: `patient@example.com` / `Patient@123`
- **Patient 2**: `patient2@example.com` / `Patient@123`
- **30+ appointment slots** for next 7 days

---

## Step 4: Access the Application

Open your browser and navigate to:

```
http://localhost:5173
```

You should see the **Clinic Care** landing page with options to:
- **Log in** (use demo accounts above)
- **Register as Patient** (create new patient account)

---

## Step 5: Test the Application

### Test Admin Account

1. Click **Log in**
2. Email: `admin@clinic.com` Password: `Admin@123`
3. You'll see the **Admin Dashboard** with options to:
   - View all users
   - Create new doctors/admins
   - Manage slots

### Test Doctor Account

1. Log in with `dr.smith@clinic.com` / `Doctor@123`
2. You'll see the **Doctor Dashboard** with:
   - View appointments
   - Update profile (working hours, leave days)
   - Confirm appointments
   - Create visit notes with prescriptions

### Test Patient Account

1. Log in with `patient@example.com` / `Patient@123`
2. You'll see the **Patient Dashboard** with:
   - View appointments
   - Search doctors by specialization
   - Book new appointments
   - Fill pre-visit symptom forms
   - View visit summaries

### Test Full Appointment Flow

1. **Log in as patient**
2. Click "Book Appointment"
3. Select a doctor (e.g., Dr. Smith - Cardiology)
4. View available slots → hold a slot
5. Confirm booking
6. Fill symptom form (watch for LLM analysis)
7. **Log out & log in as doctor**
8. View appointments → Confirm appointment
9. Create visit note with prescription
10. **Log out & log in as patient**
11. View visit summary (includes LLM-generated patient summary)

---

## Step 6: Monitor Background Jobs

The system runs two background jobs:

### Reminder Job (every 15 minutes)

Sends:
- Appointment reminders 24 hours before
- Medication reminders based on prescriptions

Check MongoDB:
```bash
db.medicationreminders.find({ status: "scheduled" })
```

### Email Retry Job (every 10 minutes)

Retries failed emails. Check:
```bash
db.emaillogs.find({ status: { $in: ["pending", "failed"] } })
```

---

## Development Tips

### Hot Reload

Both frontend (Vite) and backend (nodemon) automatically reload on file changes. Just save and refresh/wait.

### Debug Backend

Add `console.log` statements or use:

```bash
# Start with debugging enabled
NODE_DEBUG=* npm run dev

# Or use a debugger
node --inspect=9229 server.js
```

Then open `chrome://inspect` in Chrome.

### View MongoDB Data

**Using MongoDB Compass:**
1. Connect to `mongodb://localhost:27017`
2. Select database `healthcare_appointment_manager`
3. Browse collections: Users, Appointments, Slots, etc.

**Using CLI (mongosh):**
```bash
# Start mongosh
mongosh

# Select database
use healthcare_appointment_manager

# Query examples
db.users.find()
db.appointments.find()
db.slots.find()
```

### Test API Endpoints

**Using cURL:**
```bash
# Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "password": "TestPassword123"
  }'

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123"
  }'
```

**Using Postman:**
1. Create a new collection
2. POST to `http://localhost:5000/api/auth/register`
3. Copy token from response
4. In subsequent requests, add Authorization header: `Bearer <token>`

---

## Troubleshooting

### MongoDB Connection Failed

```
Error: MONGO_URI is not set in environment variables
```

**Solution:**
- Check `backend/.env` exists and contains `MONGO_URI`
- Ensure MongoDB is running: `mongod` or MongoDB Atlas is accessible
- Test connection: `mongodb://localhost:27017` (replace host/port as needed)

### Port Already in Use

```
Error: listen EADDRINUSE :::5000
```

**Solution:**
```bash
# Kill process on port 5000
lsof -ti:5000 | xargs kill -9  # macOS/Linux
netstat -ano | findstr :5000   # Windows, then taskkill /PID <pid> /F
```

### CORS Error in Frontend

```
Access to XMLHttpRequest blocked by CORS policy
```

**Solution:**
- Check `backend/.env` has correct `CLIENT_URL`
- Ensure backend is running on port 5000
- Check `VITE_API_URL` in `frontend/.env.local` matches

### LLM API Rate Limited

```
Error: 429 Too Many Requests
```

**Solution:**
- Wait a few minutes and retry
- Use a local LLM (Ollama) to avoid rate limits
- Upgrade OpenAI account tier

### Email Not Sending

```
Error: Invalid credentials
```

**Solution:**
- Verify SMTP credentials are correct
- For SendGrid: Use API key (not regular password)
- For Gmail: Use app password (not account password)
- Check Email_LOG collection for errors: `db.emaillogs.find({ status: "failed" })`

---

## File Structure Reference

```
healthcare-appointment-manager/
├── backend/
│   ├── server.js                 # Entry point
│   ├── .env                      # Configuration (create from .env.example)
│   ├── .env.example              # Config template
│   ├── package.json
│   ├── config/
│   │   └── db.js                 # MongoDB connection
│   ├── models/                   # Mongoose schemas
│   │   ├── User.js
│   │   ├── DoctorProfile.js
│   │   ├── Appointment.js
│   │   ├── Slot.js
│   │   ├── SymptomForm.js
│   │   ├── VisitNote.js
│   │   ├── EmailLog.js
│   │   └── MedicationReminder.js
│   ├── routes/                   # Express route handlers
│   │   ├── authRoutes.js
│   │   ├── adminRoutes.js
│   │   ├── doctorRoutes.js
│   │   ├── patientRoutes.js
│   │   └── appointmentRoutes.js
│   ├── services/                 # Business logic
│   │   ├── slotService.js        # Slot state machine
│   │   ├── llmService.js         # LLM integration
│   │   ├── emailService.js       # Email sending
│   │   └── calendarService.js    # Google Calendar API
│   ├── middleware/               # Express middleware
│   │   ├── auth.js               # JWT & role validation
│   │   └── errorHandler.js       # Error handling
│   ├── jobs/                     # Background jobs
│   │   ├── reminderJob.js        # Appointment & medication reminders
│   │   └── emailRetryJob.js      # Email retry queue
│   └── utils/
│       └── seed.js               # Database seeding
│
├── frontend/
│   ├── index.html
│   ├── .env.local                # Configuration (create from .env.example)
│   ├── .env.example              # Config template
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx               # Root component
│       ├── main.jsx              # Entry point
│       ├── api/
│       │   └── axios.js          # API client setup
│       ├── context/
│       │   └── AuthContext.jsx   # Authentication state
│       ├── pages/
│       │   ├── Landing.jsx
│       │   ├── Login.jsx
│       │   ├── Register.jsx
│       │   ├── AdminDashboard.jsx
│       │   ├── DoctorDashboard.jsx
│       │   └── PatientDashboard.jsx
│       ├── components/
│       │   ├── Navbar.jsx
│       │   ├── ProtectedRoute.jsx
│       │   └── StatusBadge.jsx
│       └── styles/
│           └── global.css
│
├── SCHEMA_DOCUMENTATION.md       # Complete schema reference
├── API_ROUTES.md                 # API endpoint documentation
├── SYSTEM_DESIGN.md              # System architecture & design decisions
├── README.md                     # Project overview
└── SETUP.md                      # This file
```

---

## Next Steps

### Enhance the Application

1. **Add payment integration** (Stripe for appointment fees)
2. **Implement notifications** (SMS via Twilio, push notifications)
3. **Add telemedicine** (Zoom/Jitsi integration)
4. **Build mobile apps** (React Native / Flutter)
5. **Deploy to cloud** (AWS, Azure, Heroku, Railway, Vercel)

### Documentation

- Read `SCHEMA_DOCUMENTATION.md` for database design details
- Read `API_ROUTES.md` for complete API reference
- Read `SYSTEM_DESIGN.md` for architecture decisions

### Testing

- Write unit tests (Jest for backend, Vitest for frontend)
- Write integration tests (Supertest for API)
- Write E2E tests (Playwright/Cypress for frontend)

### Production Deployment

1. Set up CI/CD pipeline (GitHub Actions, GitLab CI, etc.)
2. Configure production environment variables
3. Set up database backups
4. Configure monitoring & alerting
5. Set up error tracking (Sentry, LogRocket)

---

## Support & Resources

- **MongoDB Docs**: [mongodb.com/docs](https://mongodb.com/docs)
- **Express.js Docs**: [expressjs.com](https://expressjs.com)
- **React Docs**: [react.dev](https://react.dev)
- **Vite Docs**: [vitejs.dev](https://vitejs.dev)
- **Node.js Docs**: [nodejs.org/docs](https://nodejs.org/docs)
- **JWT Debugging**: [jwt.io](https://jwt.io)

---

## Summary

You now have a complete, production-ready Healthcare Appointment Manager with:
- ✅ User authentication & role-based access control
- ✅ Appointment booking with concurrency-safe slots
- ✅ Pre-visit symptom analysis with LLM
- ✅ Post-visit clinical notes & patient summaries
- ✅ Email notifications with retry logic
- ✅ Google Calendar integration
- ✅ Background job scheduling
- ✅ Comprehensive error handling

Happy coding! 🚀
