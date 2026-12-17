# Nexus EDU — 4-in-1 Academic Management Platform

**Attendance, Grading, Enrollment & Survey Management in one system.**

Nexus EDU is a complete school-administration platform that combines four dedicated
management systems — **AMS** (Attendance), **GMS** (Grading), **EMS** (Enrollment)
and **SMS** (Surveys) — into a single web application with one shared student/course
database, one sidebar per system, cross-system analytics, and a fast Elysia.js API.

![Overview dashboard](docs/previews/overview.png)

---

## Table of Contents

- [What is this for?](#what-is-this-for)
- [The 4-in-1 concept](#the-4-in-1-concept-how-the-four-systems-connect)
- [Screenshots](#screenshots)
- [The four systems, explained](#the-four-systems-explained)
- [Shared modules](#shared-modules)
- [Tech stack & languages](#tech-stack--languages-used)
- [Prerequisites](#prerequisites)
- [How to run it, step by step](#how-to-run-it-step-by-step)
- [How to use it (walkthrough)](#how-to-use-it-walkthrough)
- [API reference](#api-reference-elysia-backend)
- [Configuration](#configuration)
- [Project structure](#project-structure)
- [Scripts](#bun-scripts)
- [Troubleshooting](#troubleshooting)

---

## What is this for?

Schools normally juggle separate tools for taking attendance, entering grades,
admitting students, and running feedback surveys — each with its own logins and
its own copy of the student list. Nexus EDU replaces all of that with **one
platform, one student record, four specialized systems**:

- A registrar admits an applicant in **EMS** — the moment they are enrolled, a
  student record exists everywhere else automatically.
- A teacher takes attendance in **AMS** (QR, biometric, or manual) — presence
  rates immediately feed risk alerts and the analytics correlation with GPA.
- Grades entered in **GMS** are weighted per assessment, compute GPAs live, and
  produce printable transcripts.
- Student feedback is collected in **SMS** with a visual survey builder,
  conditional questions, and an anonymised response inbox.
- Everything flows into **Analytics**: attendance × GPA correlation, enrollment
  funnel, grade distributions, at-risk rosters, and scheduled reports.

It is built as a working demo/product prototype against a formal blueprint
(`Attendance, Grading, Enrollment and Survey Management Platform - Blueprint.pdf`)
with seeded demo data (60 students, 12 courses, surveys, applications).

## The 4-in-1 concept: how the four systems connect

Each system has **its own sidebar, pages, buttons and management features**, but
they all read and write the **same shared records** (`students`, `courses`,
`applications`, `attendance`, `assessments`, `grades`, `surveys`, `responses`,
`audit_logs`). That is what makes it "4-in-1" instead of four separate apps:

```mermaid
flowchart LR
    subgraph EMS["EMS · Enrollment"]
        APP[Applications pipeline<br/>submitted → documents → accepted → enrolled]
    end
    SHARED[("Shared records<br/>students · courses<br/>audit log")]
    subgraph AMS["AMS · Attendance"]
        REG[Live register<br/>QR / biometric / manual]
    end
    subgraph GMS["GMS · Grading"]
        GB[Gradebook · weighted GPA<br/>transcripts]
    end
    subgraph SMS["SMS · Surveys"]
        SV[Surveys · responses<br/>sentiment]
    end
    APP -->|Enroll creates a Student record| SHARED
    SHARED --> REG
    SHARED --> GB
    SHARED --> SV
    REG -->|presence feeds risk + GPA correlation| AN[Analytics]
    GB --> AN
    APP --> AN
    SV --> AN
```

Real cross-system examples you can try in the app:

1. **EMS → everywhere:** In Enrollment, move an application to *Enrolled*. A
   student record is created and the person instantly appears in Students,
   can be marked in AMS, graded in GMS, and surveyed in SMS.
2. **AMS ↔ GMS:** A student's attendance rate and GPA are computed from the same
   record — the Analytics page plots their correlation and flags students who
   are both absent often and failing.
3. **Shared notifications & audit:** Every action in any system (marking,
   grading, promoting a waitlist applicant…) writes to one audit log and the
   notification bell in the header.
4. **One identity:** The profile menu lives only in the header; the sidebar is
   per-system navigation with a "Switch system" block showing live record
   counts. The hamburger collapses it to an icon rail (desktop) or a drawer
   (mobile); `Ctrl/Cmd + B` toggles it too.

## Screenshots

| System | Preview |
| --- | --- |
| Attendance (AMS) | ![Attendance](docs/previews/attendance.png) |
| Grading (GMS) | ![Grading](docs/previews/grading.png) |
| Enrollment (EMS) | ![Enrollment](docs/previews/enrollment.png) |
| Surveys (SMS) | ![Surveys](docs/previews/survey.png) |
| Analytics (shared) | ![Analytics](docs/previews/analytics.png) |

---

## The four systems, explained

### 🔵 AMS — Attendance Management System (blue)

Purpose: capture and monitor student presence for every course session.

| Page (route) | What it does |
| --- | --- |
| **Live register** (`/attendance`) | Take attendance for a course + date: per-student Present/Late/Absent/Excused marking, QR check-in simulation, biometric sync, "mark all present", guardian notifications for absent students. |
| **Roster & alerts** (`/attendance/roster`) | Every enrolled student with term presence rate, risk band (critical/watch/healthy), per-row **P/L/A/E quick-mark** for the latest session, advisor notify + batch check-ins, CSV export. |
| **Session log** (`/attendance/sessions`) | Historical sessions by date/course with attendance summaries. |
| **Reports** (`/attendance/reports`) | Course/comparison attendance analytics, at-risk lists, report scheduling and export. |

### 🟣 GMS — Grading Management System (violet)

Purpose: weighted gradebooks, GPA computation, assessment design, transcripts.

| Page (route) | What it does |
| --- | --- |
| **Gradebook** (`/grading`) | Enter/edit scores per student × assessment; weighted percentages, letter grades and GPAs recalculate live everywhere; create assessments inline; export CSV; per-student transcript dialog with Print/PDF. |
| **Assessments** (`/grading/assessments`) | Design a course's assessments (type, weight %, max score, due date) with a 100%-weighting guard; **edit/delete** assessments (deleting cascades grades and recomputes GPAs). |
| **Transcripts** (`/grading/transcripts`) | Official transcript per student (term or cumulative): course rows, credits, GPA. **Issue transcript** permanently records issuance on the student record; **Print/PDF** prints a clean copy. |
| **Reports** (`/grading/reports`) | Grade distributions, pass/honours stats, dean's summary export. |

### 🟢 EMS — Enrollment Management System (emerald)

Purpose: the full admissions pipeline — from first application to enrolled
student — plus seat/capacity planning.

| Page (route) | What it does |
| --- | --- |
| **Enrollment overview** (`/enrollment`) | Admissions funnel, stage counts, register a new applicant, quick stage actions. |
| **Applications** (`/enrollment/applications`) | Pipeline management: filter by stage, open an applicant to advance/Reject, **edit** name/email/score/documents, **delete** applications, create new ones. **Enrolling creates a real Student record** visible in all other systems. |
| **Capacity** (`/enrollment/capacity`) | Seats filled per course with **± capacity steppers**, department utilization, near-capacity watchlist with one-click **Add section** (creates a mirrored course), and the **waitlist with Promote** (promoting enrolls the applicant). |
| **Reports** (`/enrollment/reports`) | Funnel analytics, acceptance/yield rates, intake CSV export, admissions board-pack export. |

### 🟠 SMS — Survey Management System (amber)

Purpose: build feedback surveys, collect responses, analyse sentiment.

| Page (route) | What it does |
| --- | --- |
| **Surveys** (`/survey`) | Survey list with status (draft/active/closed), launch/close/reopen, **delete**, results breakdowns per question, respond (as a student), CSV export of results. |
| **Builder** (`/survey/builder`) | Visual survey builder: typed questions (rating, multiple choice, text…), required flags, conditional logic, audience targeting, launch now or save as draft. Recent surveys can be deleted here too. |
| **Responses** (`/survey/responses`) | Response inbox with filters, average rating & sentiment analysis, detail dialog, CSV export, and **Mark reviewed** (persisted). |
| **Templates** (`/survey/templates`) | Six ready-made templates; clone one as a draft or launch it directly. |

### Shared modules (all systems)

| Page (route) | What it does |
| --- | --- |
| **Overview** (`/`) | Cross-system dashboard: KPIs, live activity/audit feed, per-system summaries. |
| **Analytics** (`/analytics`) | Attendance × GPA correlation scatter, enrollment funnel, grade distribution, department scorecards, at-risk roster. **Scheduled reports persist** in the browser; **Run now** downloads a real CSV. |
| **Students** (`/students`) | The shared student directory: search/filter/sort, full profile dialog (courses, attendance, grades, notes, status editing), **Add student** (with course enrollment), **Withdraw** a student (cascades everywhere), CSV export. |
| **Courses** (`/courses`) | Course catalog: **create/edit/delete** sections (code, instructor, credits, capacity, schedule, room, accent color). Deleting cascades enrollments/grades/attendance and updates every system. |
| **Settings** (`/settings`) | Term dates, access scopes & API tokens, notification preferences and identity (**persisted**), API base URL, data snapshot export/import, demo dataset reset. |

## Tech stack & languages used

| Layer | Technology | Language |
| --- | --- | --- |
| Frontend framework | **Next.js 16.3** (App Router, static prerendering, production server) | TypeScript |
| UI library | **React 19.2** | TypeScript (TSX) |
| Styling | **Tailwind CSS 4** + custom design tokens, per-system accent colors | CSS |
| Components | Radix UI (dialogs, selects, dropdowns… via shadcn-style components), Lucide icons | TypeScript |
| Charts | Recharts 3 (lazy-loaded chunks) | TypeScript |
| Animations | Custom letter-stagger reveals + count-up numbers (transform/opacity only, `prefers-reduced-motion` respected), Sonner toasts | TypeScript/CSS |
| Backend API | **Elysia.js 1.4** on Bun — 8 REST endpoints + health, TypeBox validation, bearer-token scope enforcement | TypeScript |
| Runtime / package manager | **Bun** (dev mode `--watch`, production start) | — |
| Client data layer | React context store (`src/lib/store.tsx`) over seeded demo data, persisted to `localStorage` | TypeScript |
| Type safety | TypeScript 5 (`bun run typecheck`) | — |

**Language summary:** the entire codebase is **TypeScript** (frontend, API and
shared business logic), with CSS for styling. No runtime JavaScript-only files.
The Elysia API is served on port **3001** and Next.js proxies `/api/*` to it —
in production the UI itself runs entirely from static assets, so navigation is
near-instant.

## Prerequisites

- **Bun** ≥ 1.1 — <https://bun.sh> (`curl -fsSL https://bun.sh/install | bash`, or PowerShell on Windows). Bun is used for installs, scripts, and running both servers.
- (Optional) A modern browser — Chrome/Edge/Firefox/Safari.

No database or env setup is required for the demo: data is seeded automatically.

## How to run it, step by step

Open **two terminals** in the project folder. The API and the frontend are
separate processes; the frontend proxies API calls to Elysia.

### 1. Install dependencies (once)

```bash
cd msms            # the project folder
bun install
```

### 2. Terminal 1 — start the Elysia API (port 3001)

```bash
bun run api        # development, auto-restarts on changes (bun --watch)
# …or production mode:
bun run api:start
```

Verify it is alive: open <http://localhost:3001/api/health> →
`{"ok":true,"data":{"status":"ok","runtime":"elysia"},...}`

### 3. Terminal 2 — start the frontend (port 4000)

**Option A — development (live reload, best for editing code):**

```bash
bun run dev --port 4000
```

**Option B — production (recommended, fastest page loads):**

```bash
bun run build
bun run start --port 4000
```

> After changing frontend code in production mode, re-run `bun run build` and
> restart `bun run start --port 4000` to see your changes.

### 4. Open the app

Open **<http://localhost:4000>** in your browser. You land on the Overview
dashboard with the seeded demo dataset (60 students, 12 courses).

### 5. (Optional) Type-check

```bash
bun run typecheck
```

## How to use it (walkthrough)

A typical end-to-end story across all four systems:

1. **Admit a student (EMS):** Enrollment → *Applications* → **New application**
   (name, email, program). Open the applicant, verify documents, set a score,
   then advance: *Under review → Accepted → Enrolled*. 🎉 A student record is
   created — check **Students** to see them.
2. **Take attendance (AMS):** Attendance → *Live register* → pick a course and
   date → use **Start QR check-in** (simulated scans), **Mark register
   present**, or click per-student ✓/🕐/✗/📄. Absent students with patterns
   appear in alerts; hit **Notify absent** to log guardian notices.
3. **Grade the class (GMS):** Grading → *Assessments* → **New assessment**
   (e.g. Quiz 02, 15%). Then *Gradebook*: type scores — weighted grades, letter
   grades and GPAs update instantly. Open a student → **Download PDF** for
   their transcript.
4. **Issue a transcript (GMS):** *Transcripts* → select the student →
   **Issue transcript** (the button flips to "Transcript issued" and stays),
   then **Print / PDF** to save the official copy.
5. **Ask for feedback (SMS):** Surveys → *Templates* → **Use template** (or
   *Builder* to create your own with conditional questions) → **Launch**.
   Open the survey → **Respond** to simulate a student submission.
6. **Review responses (SMS):** *Responses* inbox → filter by sentiment → open a
   response → **Mark reviewed** (persists after reload) → **Export CSV**.
7. **Manage capacity (EMS):** *Capacity* → use **− / +** steppers to change
   seats, **Promote** a waitlisted applicant, or **Add section** for an
   oversubscribed course (creates e.g. `CS-201-B` instantly).
8. **Analyse everything (Analytics):** check the attendance × GPA correlation,
   save a **scheduled report** (it persists), and **Run now** to download the
   CSV. **Settings** holds term dates, API tokens and dataset reset.

Sidebar tips: the hamburger (or `Ctrl/Cmd + B`) collapses the sidebar to an
icon rail; "Switch system" jumps between AMS/GMS/EMS/SMS with live counts; your
profile menu is in the header (top-right) only.

## API reference (Elysia backend)

Base URL: `http://localhost:3001/api` (also reachable through the frontend at
`http://localhost:4000/api/...`). All responses use the envelope
`{ ok, data, meta }` / `{ ok:false, error:{ code, message } }`.

| Method & path | Scope | Description |
| --- | --- | --- |
| `GET /api/health` | — | Health check (`runtime: "elysia"`) |
| `POST /api/attendance/mark` | `attendance:write` | Mark one student present/late/absent/excused |
| `POST /api/attendance/bulk` | `attendance:write` | Bulk-mark a course roster for a session date |
| `POST /api/grades/submit` | `grades:write` | Submit/update a score for an assessment |
| `GET /api/grades/aggregate?courseId=\|studentId=` | `grades:read` | Weighted aggregation for a course, student, or platform |
| `POST /api/enrollment/register` | `enrollment:write` | Register a new application (submitted stage) |
| `GET /api/enrollment/status?id=\|email=` | `enrollment:read` | Application stage trail, funnel and stage counts |
| `POST /api/survey/create` | `survey:write` | Create a survey with typed, optionally-required questions |
| `POST /api/survey/response` | `survey:respond` | Submit a response (conditional required-question checks) |

### Authentication (demo bearer tokens)

Send `Authorization: Bearer <token>`:

| Token | Role | Scopes |
| --- | --- | --- |
| `nexus-demo-token` | admin | `*` (everything) |
| `faculty-token` | faculty | `attendance:write`, `grades:write`, `grades:read`, `students:read`, `survey:respond` |
| `registrar-token` | registrar | `enrollment:write`, `enrollment:read`, `students:read`, `analytics:read` |
| `analyst-token` | analyst | `analytics:read`, `grades:read`, `enrollment:read` |

Quick test:

```bash
curl http://localhost:3001/api/health

curl -X POST http://localhost:3001/api/attendance/mark \
  -H "Authorization: Bearer faculty-token" \
  -H "Content-Type: application/json" \
  -d '{"courseId":"cs-201","studentId":"STU-1002","status":"present","method":"qr"}'
```

## Configuration

| Variable | Default | Used by |
| --- | --- | --- |
| `PORT` | `3001` | Elysia API port |
| `HOST` | `127.0.0.1` | Elysia API host |
| `ELYSIA_URL` | `http://127.0.0.1:3001` | Next.js rewrite target for `/api/*` |

Example: `ELYSIA_URL=http://127.0.0.1:3001 bun run start --port 4000`

## Project structure

```
msms/
├── server/                  # Elysia API (Bun)
│   ├── index.ts             #   entry point (PORT/HOST)
│   ├── app.ts               #   routes + TypeBox schemas
│   └── http.ts              #   tokens, scopes, CORS, envelopes
├── src/
│   ├── app/                 # Next.js App Router pages
│   │   ├── page.tsx         #   Overview dashboard
│   │   ├── attendance/      #   AMS: register, roster, sessions, reports
│   │   ├── grading/         #   GMS: gradebook, assessments, transcripts, reports
│   │   ├── enrollment/      #   EMS: overview, applications, capacity, reports
│   │   ├── survey/          #   SMS: surveys, builder, responses, templates
│   │   ├── analytics/  students/  courses/  settings/
│   │   └── layout.tsx, globals.css, icon.svg, manifest.ts
│   ├── components/          # app-shell (sidebar/header), common, charts, animated…
│   └── lib/
│       ├── store.tsx        # client data store (all CRUD + audit + persistence)
│       ├── seed.ts          # demo seed dataset
│       ├── server-store.ts  # API-side in-memory store
│       ├── analytics.ts     # GPA / attendance / correlation computations
│       ├── modules.ts       # per-system nav, colors, hero images
│       └── types.ts         # shared TypeScript types
├── public/images/           # locally-hosted hero photos (fast loads)
├── docs/previews/           # README screenshots
└── package.json
```

## Data & persistence

- **Web UI:** the client store is seeded from `src/lib/seed.ts` on first load
  and persisted in the browser (`localStorage`, key `nexus-edu-platform`,
  schema v4). Every create/edit/delete, notification and audit entry survives
  reloads. **Settings → Reset demo dataset** restores the seed.
- **API:** the Elysia server keeps its own in-memory demo store
  (`src/lib/server-store.ts`, seeded on boot; resets when the API restarts).
- All mutations recompute derived values (GPAs, attendance rates, capacity,
  funnel counts) so every system always shows consistent numbers.

## Bun scripts

| Command | What it does |
| --- | --- |
| `bun install` | Install dependencies |
| `bun run dev --port 4000` | Frontend dev server with live reload |
| `bun run build` | Production build of the frontend |
| `bun run start --port 4000` | Serve the production build |
| `bun run api` | Elysia API with `--watch` (port 3001) |
| `bun run api:start` | Elysia API (production mode) |
| `bun run typecheck` | TypeScript check (`tsc --noEmit`) |

## Troubleshooting

- **Port already in use:** stop the old process (`bun run` servers) or pick
  another port: frontend `--port 4001`, API `PORT=3002` (+ matching
  `ELYSIA_URL`).
- **Changes not showing (production):** rebuild — `bun run build`, then restart
  `bun run start --port 4000` (stop the old one first).
- **401 from the API:** include the bearer token header (see tokens table).
- **`/api/health` fails through :4000:** the Elysia server (port 3001) is not
  running — start Terminal 1 above.
- **Stale/wedged data:** Settings → *Reset demo dataset* restores the seed in
  the current browser.
