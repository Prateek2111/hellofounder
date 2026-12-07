# Hello Founder — AI Founder Outreach for Indian Startups

**Hello Founder** is a Mapped-style AI outreach platform built for connecting with **Indian startup founders**. Users sign in with Google, upload their PDF resume (stored on Cloudinary and parsed for skills, education, and experience), get ranked matches against a curated Supabase database of Indian startup founders, review/edit personalized cold emails, send test emails automatically via the Gmail API, and track replies.

### Demo Video (Proof of Working App)
- [Watch Hello Founder Demo Video](https://photos.app.goo.gl/uxWbkggdaMSCRTtw7)

---

## Key Features

1. **Google-Only Authentication + Gmail OAuth Consent (Firebase)**
   - Sign in and sign up exclusively with **Google** via Firebase Authentication (`frontend/src/lib/firebase.ts`).
   - Requests `gmail.send` and `gmail.readonly` OAuth scopes on sign-in so users can send emails and sync replies directly from their Gmail account.

2. **Strict 2-Step Resume & Background Onboarding (`/upload-resume`)**
   - **Step 1 (PDF Resume Upload)**: Users upload a `.pdf` resume (max 5 MB). It is uploaded to **Cloudinary** (`POST /api/profile/upload-resume`) and parsed locally (`pdfjs-dist` in `frontend/src/lib/resume.ts`) to auto-extract email, education, past companies, skills, and sector interests.
   - **Step 2 (Review & Complete Profile)**: Users review/edit the auto-filled background fields and set their opportunity goal, then save to Supabase (`PUT /api/profile`).
   - **Dashboard Gate**: `/dashboard` is locked until both the Cloudinary PDF resume and required profile fields (`name`, `email`, `skills`, `goal`) are completed.

3. **Sidebar Outreach Workspace (`/dashboard`)**
   - **Find People**: Ranks Indian startup founders from Supabase (`GET /api/founders`) by shared institution (+40), past company (+30), overlapping skills (up to +20), and sector interest (+10), showing the exact reasons for each match.
   - **Profile & Email**: Displays each founder's role, company, sector, experience, education, skills, and verified public source alongside an editable personalized cold email.
   - **Automatic Gmail Sending**: `POST /api/outreach/:founderId/send` sends an RFC 2822 email through the user's Gmail account (`gmail.googleapis.com/gmail/v1/users/me/messages/send`) and stores `gmail_message_id` and `gmail_thread_id` in Supabase. *(In assignment mode, test sends are routed to the user's own email address with a `[Test]` prefix.)*
   - **Track Outreach & Reply Sync**: Lists all contacted/drafted founders with status tracking (`Draft`, `Test prepared`, `Test sent`, `Replied`, `Closed`), next-step notes, and a **Check Replies (Gmail)** button (`POST /api/outreach/sync-replies`) that inspects tracked Gmail threads and automatically marks replies as `Replied`.
   - **Sourcing & Cost**: Documents how the Indian startup database is sourced, how founder emails are discovered and verified (syntax → DNS MX → SMTP handshake), and provides an interactive **Cost per 1,000 Founders** calculator.

4. **Google Analytics (GA4)**
   - Tracks `login`, `logout`, `gmail_connected`, `cv_uploaded`, `profile_saved`, `email_sent`, `outreach_status_updated`, and `replies_synced` (`frontend/src/lib/analytics.ts`).

---

## Tech Stack

- **Frontend (`frontend/`)**: React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Framer Motion, Firebase Web SDK, `pdfjs-dist`, Vitest
- **Backend (`backend/`)**: Node.js, Express, `firebase-admin` (ID token verification), `@supabase/supabase-js` (service-role DB access), `multer` (PDF upload handling), Cloudinary REST API, Gmail REST API
- **Database (`Supabase`)**: PostgreSQL (`users`, `profiles`, `founders`, `outreach_drafts`)

---

## Project Structure

```text
hellofounder/
├── README.md
├── backend/
│   ├── config/
│   │   ├── firebase.js         # Firebase Admin SDK initialization
│   │   └── supabase.js         # Supabase service-role client
│   ├── middleware/
│   │   └── auth.js             # Verifies Firebase Bearer ID tokens
│   ├── routes/
│   │   ├── auth.js             # POST /api/auth/sync, GET /api/auth/me
│   │   ├── profile.js          # GET/PUT /api/profile, POST /api/profile/upload-resume (Cloudinary)
│   │   ├── founders.js         # GET /api/founders
│   │   └── outreach.js         # GET/PUT/DELETE /api/outreach, POST /:founderId/send, POST /sync-replies
│   ├── schema.sql              # Supabase tables, permissions, and Indian startup seed data
│   ├── server.js               # Express entry point
│   └── package.json
└── frontend/
    ├── index.html
    ├── public/favicon.svg
    ├── src/
    │   ├── components/         # Landing sections, Navbar, Footer, ProtectedRoute, AnimatedLogo
    │   ├── contexts/
    │   │   └── AuthContext.tsx # Firebase Google Auth + Gmail OAuth token state
    │   ├── data/
    │   │   ├── startups.ts     # Fallback curated Indian startups data
    │   │   └── email-domain-checks.json
    │   ├── lib/
    │   │   ├── analytics.ts    # Google Analytics (GA4) helper
    │   │   ├── api.ts          # Authenticated JSON & multipart fetch helpers
    │   │   ├── auth-routes.ts  # DEFAULT_AUTHED_ROUTE (/upload-resume), SIGNED_OUT_ROUTE (/signin)
    │   │   ├── firebase.ts     # Firebase app + GoogleAuthProvider (gmail.send, gmail.readonly)
    │   │   ├── outreach.ts     # Ranking, draft generation, fact extraction, cost estimator
    │   │   └── resume.ts       # Client-side PDF/TXT text extraction
    │   └── pages/
    │       ├── Index.tsx       # Marketing landing page
    │       ├── SignIn.tsx      # Google-only sign in
    │       ├── SignUp.tsx      # Google-only sign up
    │       ├── UploadResume.tsx# 2-step resume upload & profile setup
    │       └── Dashboard.tsx   # Sidebar outreach workspace
    └── package.json
```

---

## Setup Guide

### 1. Supabase (Database)
1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `backend/schema.sql`, and click **Run**.
   - This creates `public.users`, `public.profiles`, `public.founders`, and `public.outreach_drafts`, disables RLS for backend `service_role` access, grants table privileges, and seeds the Indian startup founders pool.
3. Go to **Project Settings → API** and copy your **Project URL** and **`service_role` secret key**.

### 2. Firebase & Google Cloud (Google Auth + Gmail API)
1. Create a project at [console.firebase.google.com](https://console.firebase.google.com).
2. Go to **Authentication → Sign-in method** and enable **Google**.
3. Go to **Project Settings → General → Your apps → Web (`</>`)** to get your `VITE_FIREBASE_*` keys.
4. Go to **Project Settings → Service accounts → Generate new private key** to get your Firebase Admin credentials (`project_id`, `client_email`, `private_key`).
5. In [Google Cloud Console](https://console.cloud.google.com/) (for the same project):
   - Go to **APIs & Services → Library**, search for **Gmail API**, and click **Enable**.
   - Go to **APIs & Services → OAuth consent screen**: keep **Publishing status** on **Testing** and add your Gmail address(es) under **Test users** (free mode, up to 100 testers).

### 3. Cloudinary (PDF Resume Storage)
1. Create a free account at [cloudinary.com](https://cloudinary.com).
2. From the **Dashboard / API Keys**, copy your **Cloud Name**, **API Key**, and **API Secret** (or create an unsigned upload preset).

### 4. Google Analytics 4 (Optional)
1. Create a GA4 property at [analytics.google.com](https://analytics.google.com) and copy your Measurement ID (`G-XXXXXXXXXX`).

### 5. Environment Variables

Create `backend/.env`:
```env
PORT=5000
FRONTEND_URL=http://localhost:8080,http://localhost:5173

SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key

FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxxxx@your-firebase-project-id.iam.gserviceaccount.com
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nYOUR_PRIVATE_KEY\n-----END PRIVATE KEY-----\n"

CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-cloudinary-api-key
CLOUDINARY_API_SECRET=your-cloudinary-api-secret
```

Create `frontend/.env`:
```env
VITE_API_URL="http://localhost:5000"
VITE_FIREBASE_API_KEY="your-firebase-api-key"
VITE_FIREBASE_AUTH_DOMAIN="your-project-id.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="your-project-id"
VITE_FIREBASE_STORAGE_BUCKET="your-project-id.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="your-messaging-sender-id"
VITE_FIREBASE_APP_ID="your-app-id"
VITE_GA_MEASUREMENT_ID="G-XXXXXXXXXX"
```

---

## Running Locally

### Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### Start the Backend
```bash
cd backend
npm run dev
```
Health check: `http://localhost:5000/api/health`

### Start the Frontend
```bash
cd frontend
npm run dev
```
App URL: `http://localhost:8080`

---

## Build & Tests

Run TypeScript check, production build, and Vitest unit tests in `frontend/`:
```bash
cd frontend
npx tsc --noEmit
npm run build
npm test
```

---

## API Reference

All `/api/*` endpoints (except `/api/health`) require `Authorization: Bearer <firebase_id_token>`.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Server health check |
| `POST` | `/api/auth/sync` | Upserts authenticated Google user in `public.users` |
| `GET` | `/api/auth/me` | Fetches current user record |
| `GET` | `/api/profile` | Fetches current user's background profile |
| `PUT` | `/api/profile` | Saves/updates background profile |
| `POST` | `/api/profile/upload-resume` | Uploads PDF resume (`multipart/form-data`) to Cloudinary and saves `resume_url` |
| `GET` | `/api/founders` | Lists curated Indian startup founders from `public.founders` |
| `GET` | `/api/outreach` | Lists user's outreach drafts & tracking records |
| `PUT` | `/api/outreach/:founderId` | Creates/updates draft, status, or notes |
| `POST` | `/api/outreach/:founderId/send` | Sends email via Gmail API (`gmail.send`) and stores `gmail_thread_id` |
| `POST` | `/api/outreach/sync-replies` | Checks tracked Gmail threads (`gmail.readonly`) and updates status to `Replied` |
| `DELETE` | `/api/outreach/:founderId` | Deletes an outreach draft |

