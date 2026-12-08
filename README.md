<div align="center">

<img src="./frontend/public/images/trylo-icon.png" alt="TryLo Logo" width="110" />

# TryLo — Beta Testing Marketplace

**Connecting early-stage startups with verified beta testers for structured testing, actionable bug intelligence, and rapid product iteration.**

[![Live App](https://img.shields.io/badge/Live%20App-Vercel-087C80?style=for-the-badge&logo=vercel&logoColor=white)](https://trylo-nine.vercel.app/)
[![Backend API](https://img.shields.io/badge/Backend%20API-Render-07545A?style=for-the-badge&logo=render&logoColor=white)](https://trylo-863i.onrender.com)
[![API Docs](https://img.shields.io/badge/Swagger%20Docs-OpenAPI-0E7C57?style=for-the-badge&logo=fastapi&logoColor=white)](https://trylo-863i.onrender.com/docs)
[![Database](https://img.shields.io/badge/Database-Supabase%20PostgreSQL-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)
[![GitHub Repo](https://img.shields.io/badge/Repository-mitalikakhosla25%2FTryLo-102A35?style=for-the-badge&logo=github&logoColor=white)](https://github.com/mitalikakhosla25/TryLo)

[Live Demo](https://trylo-nine.vercel.app/) • [API Docs](https://trylo-863i.onrender.com/docs) • [API Health](https://trylo-863i.onrender.com/api/health) • [DB Health](https://trylo-863i.onrender.com/api/health/db) • [Architecture](#architecture-overview) • [Quickstart](#local-development-quickstart)

</div>

---

## Live Links & Quick Access

| Resource | URL | Purpose |
|---|---|---|
| **Web Application (Frontend)** | [https://trylo-nine.vercel.app/](https://trylo-nine.vercel.app/) | React 19 + Vite SPA hosted on Vercel |
| **Backend API Root** | [https://trylo-863i.onrender.com/](https://trylo-863i.onrender.com/) | FastAPI service hosted on Render |
| **Interactive Swagger Docs** | [https://trylo-863i.onrender.com/docs](https://trylo-863i.onrender.com/docs) | Live OpenAPI endpoint explorer |
| **API & DB Health Probes** | [/api/health](https://trylo-863i.onrender.com/api/health) · [/api/health/db](https://trylo-863i.onrender.com/api/health/db) | Service & PostgreSQL latency verification |
| **Source Repository** | [github.com/mitalikakhosla25/TryLo](https://github.com/mitalikakhosla25/TryLo) | Full-stack monorepo (`frontend/` & `backend/`) |

> **Note:** The Render backend runs on the Free tier and automatically wakes on the first request after 15 minutes of inactivity (~30–50s cold start).

---

## Architecture Overview

TryLo follows a **modular monolith** architecture with strict role isolation, same-origin proxy routing in production (to keep `HttpOnly` + CSRF cookies seamless across Vercel and Render), and hybrid offline/LLM AI intelligence.

```mermaid
flowchart LR
    User["Founder / Tester Browser"] -->|HTTPS| Vercel["Vercel CDN + SPA\n(trylo-nine.vercel.app)"]
    Vercel -->|"/api/* Same-Origin Rewrite\n(vercel.json)"| Render["Render FastAPI Service\n(trylo-863i.onrender.com)"]
    Render -->|"SQLAlchemy 2.x + Psycopg 3\n(Session Pooler / SSL)"| Supabase[("Supabase PostgreSQL")]
    Render -->|"Optional LLM\n(GEMINI_API_KEY)"| Gemini["Google Gemini API\n(Offline Heuristic Fallback)"]
```

### Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router 7, TanStack Query 5, Lucide React
- **Backend:** Python 3.13, FastAPI, Pydantic v2 (`pydantic-settings`), SQLAlchemy 2.x, Psycopg 3, Alembic, Argon2id (`pwdlib`), PyJWT, `httpx`
- **Database & Hosting:** Supabase PostgreSQL (production) / SQLite fallback (local dev), Vercel (frontend), Render (backend)
- **Session Security:** `HttpOnly`, `SameSite=lax` JWT cookies with double-submit `X-CSRF-Token` validation and brute-force rate limiting

---

## Implemented Feature Matrix

| Domain | Key Capabilities | Security & Integrity Controls |
|---|---|---|
| **Authentication & Sessions** | Role-based signup (`founder`, `tester`), login, logout, session hydration (`/api/auth/me`). | Argon2id password hashing, `HttpOnly` JWT cookies, double-submit CSRF headers, per-IP/email login rate limiting. |
| **Onboarding & Location Picker** | Multi-step Founder & Tester wizards; choose-only reverse location filter (`Pincode -> District -> City -> Country`). | Role guards (`WorkspaceGuard`, `require_role`), cross-role payload rejection, server-side input sanitization. |
| **Single Startup -> Multiple Campaigns** | One startup per founder (auto-synced with `FounderProfile`), campaign wizard + AI onboarding, publish/close/delete drafts. | Atomic capacity locking (`with_for_update`), owner-scoped queries (`404` on cross-tenant access), private instructions gated to accepted testers. |
| **Tester Discovery & Execution** | Public campaign discovery, screening questions, task checklist progression, structured bug reports & screen recordings. | Only `accepted` testers access instructions, tasks, and feedback submission; duplicate applications blocked. |
| **Founder Issue Triage & AI Suite** | Feedback lifecycle (`ALLOWED_TRANSITIONS`), internal notes, status history, retest requests, AI synthesis, Shadow Twin, Release Gate, & embeddable Widget. | Internal notes and history filtered out of tester views; offline heuristic engine with optional Gemini LLM elevation. |
| **Verification & Escrow Payouts** | Anti-shell startup verification, tester ATS resume scoring & credibility hub, escrow vault & simulated NPCI UPI payouts. | Validated file uploads, server-side ATS scoring, auditable disbursement ledger & CSV exports. |

---

## Interactive Project Deep-Dive

<details>
<summary><strong>1. Repository Structure</strong> (click to expand)</summary>

```text
TryLo/
├── frontend/                         # React 19 + Vite 8 + TypeScript SPA
│   ├── public/
│   │   ├── images/                   # Brand assets (transparent trylo-icon.png, carousel & showcase media)
│   │   └── documents/                # Sample attested QA CV documents
│   ├── src/
│   │   ├── api/                      # Typed API clients (auth, profile, startups, campaigns, tasks, feedback, verification, payouts, ...)
│   │   ├── components/               # UI, home carousels/timeline, location picker, campaigns, feedback, map, tester/startup hubs
│   │   ├── context/                  # AuthContext & TanStack Query hooks
│   │   ├── data/                     # Reverse pincode -> district -> city -> country hierarchy dataset
│   │   ├── pages/                    # Code-split lazy-loaded route pages
│   │   ├── App.tsx                   # Router, Suspense fallbacks, ProtectedRoute & WorkspaceGuard
│   │   └── index.css                 # Tailwind v4 design tokens & keyframes
│   ├── vercel.json                   # /api/* Render proxy rewrite + SPA fallback
│   ├── vite.config.ts                # Dev server (port 5174) + /api proxy to 127.0.0.1:8000
│   ├── package.json
│   └── .env.example
├── backend/                          # FastAPI modular monolith
│   ├── app/
│   │   ├── api/                      # Routers: health, auth, profiles, startups, campaigns, applications, tasks, feedback,
│   │   │                             # startup_verification, tester_verification, payouts, free_payments, shadow_twin, release_gate, widget, suggestions
│   │   ├── core/                     # Settings, Argon2id/JWT security, rate limiter, slug generator, LaTeX ATS scorer
│   │   ├── db/                       # Declarative Base, SQLAlchemy 2.x engine & health checks
│   │   ├── models/                   # Relational models across all domains
│   │   ├── schemas/                  # Pydantic v2 validation schemas
│   │   └── services/                 # AI copilot, synthesis, triage, simulator, shadow twin, release gate, background worker
│   ├── alembic/                      # 13 Alembic database migrations (Head: a1b2c3d4e5f6)
│   ├── tests/                        # 250 collected pytest tests
│   ├── .python-version               # Python 3.13.5 pin for Render
│   ├── requirements.txt
│   └── .env.example
├── render.yaml                       # Render Blueprint for trylo-api web service
├── start_dev.ps1 / start_dev.bat     # Local dual-server startup scripts
└── README.md
```

</details>

<details>
<summary><strong>2. Database Schema & Alembic Migration Chain</strong> (13 revisions · Head: <code>a1b2c3d4e5f6</code>)</summary>

```mermaid
flowchart TD
    R1["27b1729e8896\ncreate users"] --> R2["b3aeb2a343c7\nfounder & tester profiles"]
    R2 --> R3["fb4e67155e31\nstartups"]
    R3 --> R4["b66ba9e0dd6c\ncampaigns"]
    R4 --> R5["e82f93ab4d1c\ncampaign applications"]
    R5 --> R6["c911855b4a2e\nrejection notes"]
    R6 --> R7["d4a8e91f0c2b\ntask progress & feedback"]
    R7 --> R8["2823c68f60b5\ninternal notes, history & retest"]
    R8 --> R9A["3a9f0e1b2c4d\nstartup state column"]
    R8 --> R9B["7a8e9f1c3d2e\nverification, resumes, certs & reviews"]
    R9A --> R10["8b9f0e2d4c3f (merge)\nAI analysis jobs & synthesis"]
    R9B --> R10
    R10 --> R11["9c0f1e3d5a4b\njob recovery columns"]
    R11 --> R12["a1b2c3d4e5f6 (HEAD)\nshadow twin graphs & reproductions"]
```

```powershell
cd backend
.\.venv\Scripts\alembic current
.\.venv\Scripts\alembic upgrade head
```

</details>

<details>
<summary><strong>3. Local Development Quickstart</strong> (PowerShell · Backend <code>:8000</code> & Frontend <code>:5174</code>)</summary>

#### Prerequisites
- **Python 3.11+** (`3.13.5` tested)
- **Node.js 20+** (`v22.18.0` tested)
- **Database:** Supabase PostgreSQL URI in `backend/.env` *(or omit `.env` to auto-initialize local SQLite `backend/trylo.db`)*

#### Step 1 — Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # Add your DATABASE_URL & JWT_SECRET_KEY (or use local SQLite)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

#### Step 2 — Frontend Setup
```powershell
cd frontend
npm install
npm run lint
npm run build
npm run dev
```

- **Frontend:** [http://localhost:5174](http://localhost:5174) *(Vite proxies `/api/*` → `http://127.0.0.1:8000`)*
- **Swagger UI:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

</details>

<details>
<summary><strong>4. Production Deployment Guide</strong> (Vercel + Render + Supabase)</summary>

| Service | Platform | Key Configuration |
|---|---|---|
| **Database** | **Supabase** | Copy the **Session Pooler** URI (`aws-0-<region>.pooler.supabase.com:5432`, `?sslmode=require`) for IPv4 compatibility. |
| **Backend** | **Render** (`render.yaml`) | Root Directory: `backend` · Build: `pip install -r requirements.txt` · Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT` · Health Check: `/api/health` |
| **Frontend** | **Vercel** (`frontend/vercel.json`) | Root Directory: `frontend` · Framework: `Vite` · Leave `VITE_API_BASE_URL` **unset** so `/api/*` rewrites stay same-origin. |

#### Required Render Environment Variables
| Variable | Value / Notes |
|---|---|
| `APP_ENV` | `production` |
| `DATABASE_URL` | Supabase Session Pooler PostgreSQL URI |
| `JWT_SECRET_KEY` | 32+ random hex chars (`python -c "import secrets; print(secrets.token_hex(32))"`) |
| `CORS_ORIGINS` | `https://trylo-nine.vercel.app` |
| `COOKIE_SECURE` | `true` |
| `COOKIE_SAMESITE` | `lax` |
| `GEMINI_API_KEY` | *(Optional)* Enables Gemini LLM reasoning; offline heuristic engine runs without it |

</details>

<details>
<summary><strong>5. Verification & Security Controls</strong></summary>

- **Backend Automated Tests (`pytest`):** `250` tests collected across `backend/tests/`; core suites (`test_health.py`, `test_auth.py`, `test_profiles.py`, `test_startups.py`, `test_campaigns.py`) verified with **60 passed**.
- **Frontend Linting & Production Build:**
  - `npm run lint` (`oxlint`): **0 errors** across 112 files.
  - `npm run build` (`tsc -b && vite build`): **passed** with route-level code splitting.
- **Security Boundaries:**
  - Role-enforced endpoints (`require_role(["founder"])` / `require_role(["tester"])`).
  - Strict cross-tenant ownership checks returning `404` to prevent enumeration.
  - Confidential access instructions released only to `accepted` campaign testers; founder internal notes stripped from tester responses.
  - `APP_ENV=production` refuses startup if `JWT_SECRET_KEY` is weak or left as a development default.

</details>

---

<div align="center">

Built with **FastAPI**, **React 19**, and **Supabase** · Deployed on **[Vercel](https://trylo-nine.vercel.app/)** & **[Render](https://trylo-863i.onrender.com)**

</div>
