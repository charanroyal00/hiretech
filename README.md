# HireTrack — Job Application & Placement Management System

HireTrack is a full-stack MERN web application built to streamline college campus placements for **students** and **placement administrators**.

> **Current Status: Phase 4 & Final Integration Testing Complete (Ready for Deployment Preparation)**
> Phases 1–4 deliver the complete React + Vite + Tailwind CSS frontend, Express + Mongoose API, JWT authentication & role-based access control (with separate Student, Admin, and general login routes), Admin Job Management, Student Job Discovery & Application Submission, Admin Application Management with status audit trails, Admin Student Directory, Interview Management (IST schedule tracking), transactional Student Profile Editing, and live MongoDB aggregation dashboards. The application has not yet been deployed to production hosting.

---

## Technology Stack

- **Frontend:** React.js (JavaScript), Vite, Tailwind CSS, React Router DOM, Axios, Lucide React
- **Backend:** Node.js, Express.js (ESM), MongoDB Atlas & Mongoose, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, CORS, `dotenv`

---

## Local Installation & Setup

### 1. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```
*(Windows PowerShell note: if `npm.ps1` is blocked by execution policy, use `npm.cmd` instead of `npm`.)*

### 2. Configure Environment Variables

Copy `server/.env.example` → `server/.env`:
```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/hiretrack?retryWrites=true&w=majority
JWT_SECRET=<64-char-random-hex>
JWT_EXPIRES_IN=7d
ADMIN_NAME=Placement Administrator
ADMIN_EMAIL=admin@campus.edu
ADMIN_PASSWORD=<strong-password>
```
Generate a strong `JWT_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy `client/.env.example` → `client/.env`:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 3. MongoDB Atlas Setup
1. Create a cluster and a Database User under **Atlas → Security → Database Access** (URL-encode special characters in the password if any).
2. Whitelist your server/local IP under **Atlas → Security → Network Access**.
3. Set `MONGO_URI` in `server/.env` (note: [server/config/db.js](server/config/db.js) includes an automatic DNS SRV fallback for Windows environments where Node defaults to `127.0.0.1`).

### 4. Seed the First Admin Account
Public registration (`/api/auth/register`) only creates student accounts. Seed the first admin securely:
```bash
cd server
npm run seed:admin
```

### 5. Run Locally
```bash
# Terminal 1 — Backend (http://localhost:5000)
cd server
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd client
npm run dev
```

---

## Testing

Run the complete automated backend unit & MongoDB Atlas integration suite (Phase 3 & Phase 4 stages):
```bash
cd server
node --test --test-concurrency=1 tests/stage1.test.js tests/stage2.test.js tests/stage3.test.js tests/stage5.test.js tests/stage6.test.js tests/phase4_stage1.test.js tests/phase4_stage2.test.js tests/phase4_stage3.test.js tests/phase4_stage4.test.js
```

Run the frontend production build check:
```bash
cd client
npm run build
```

---

## Implemented API Summary

- **Health:** `GET /api/health`
- **Auth:** `POST /api/auth/register` (student-only), `POST /api/auth/login`, `GET /api/auth/me`
- **Admin Jobs (`/api/admin/jobs`):** `GET`, `POST`, `GET /:jobId`, `PUT /:jobId`, `PATCH /:jobId/status`, `DELETE /:jobId` (soft-delete)
- **Admin Applications (`/api/admin/applications`):** `GET`, `GET /:applicationId`, `PATCH /:applicationId/status` (with `statusHistory` audit trail)
- **Admin Students (`/api/admin/students`):** `GET`, `GET /:studentId`
- **Admin Interviews (`/api/admin/interviews`):** `GET`, `POST`, `GET /:interviewId`, `PUT /:interviewId`, `PATCH /:interviewId/status`, `DELETE /:interviewId` (safe cancellation)
- **Admin Analytics (`/api/admin/analytics`):** `GET /overview`, `GET /applications`, `GET /departments`, `GET /jobs`
- **Student Portal (`/api/student`):** `GET /jobs`, `GET /jobs/:jobId`, `POST /jobs/:jobId/apply`, `GET /applications`, `GET /interviews`, `GET /profile`, `PUT /profile`, `GET /analytics/overview`

---

## Production Deployment Guide (Reference)

HireTrack is designed as a decoupled **SPA Frontend + REST API Backend**:

### 1. Backend Hosting (e.g., Render, Railway, or Fly.io)
- **Root Directory:** `server`
- **Build Command:** `npm install`
- **Start Command:** `npm start` (`node server.js`)
- **Required Environment Variables:**
  - `NODE_ENV=production`
  - `PORT=5000` (or platform-injected `PORT`)
  - `CLIENT_URL=https://your-frontend-domain.vercel.app` (supports comma-separated origins)
  - `MONGO_URI=<production Atlas connection string>`
  - `JWT_SECRET=<fresh 64+ char production secret>`
  - `JWT_EXPIRES_IN=7d`
- **MongoDB Atlas Network Access:** Allow your backend host's outbound IPs (or VPC peering).
- **Initial Admin:** Run `node scripts/seedAdmin.js` once against production env (or via one-off job) with `ADMIN_EMAIL` & `ADMIN_PASSWORD`, then remove `ADMIN_PASSWORD` from runtime env if desired.

### 2. Frontend Hosting (e.g., Vercel or Netlify)
- **Root Directory:** `client`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Required Environment Variable:**
  - `VITE_API_BASE_URL=https://your-backend-domain.onrender.com/api`
- **SPA Routing Rewrite:** Configure fallback rewrite `/* -> /index.html` (status `200`) so client routes (`/login`, `/student/jobs`, `/admin/jobs`) work on direct page refresh.

---

## Feature Status

- **Implemented (Phases 1–4):** Foundation, Auth/JWT/RBAC (with separate `/student/login`, `/admin/login`, and `/login` entry flows), Student Registration, Admin Job CRUD & Soft-Delete, Student Job Browsing/Eligibility/Apply/History, Admin Application Management (`ManageApplications.jsx`), Admin Student Directory (`StudentsPage.jsx`), Interview Management (`ManageInterviews.jsx` & `InterviewSchedule.jsx`), transactional Student Profile Editing (`MyProfile.jsx`), and Live Admin & Student Analytics Dashboards.
- **Verification:** Backend integration & unit test suite (48 tests across 9 test files) and Vite production build verified; interactive browser UI walkthrough and production hosting deployment remain pending.
