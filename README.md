# Interview Journal (Intervyuh)

A personal interview tracking and reflection tool for students. Log every interview in a couple of minutes, reflect on what went well and what didn't, and let recurring weaknesses surface over time. Upcoming interviews get a prep page; questions you couldn't answer become flashcards you review until they stick.

This is a personal learning journal, not a job board, resume builder, or social platform.

## Core loop

Prepare → Interview → Reflect → Learn → Improve → Repeat

## Features

**Journal**
- Log interviews that already happened (rating, result, reflection) or ones coming up
- Applications: every company + role groups its rounds into one pipeline (Upcoming, In progress, Offer, Rejected)
- Prep page for each upcoming interview: a checklist saved to your account, your past learnings and recurring weaknesses, and questions to prepare
- Reflection drafts autosave on your device, so a closed tab or expired session loses nothing
- Search (debounced), filter by status/result/round, sort, and paginate your history

**Insights**
- Performance trend, overall vs. recent averages, and average rating per round type
- Recurring weaknesses with the sentences they came from, plus areas you've stopped struggling with
- Alerts when your recent ratings drop, or an interview is waiting for its reflection
- Weakness detection uses Claude when AI is enabled, and whole-word keyword matching (with negation handling) otherwise

**Question bank**
- Questions listed under "Questions I couldn't answer" are added automatically
- Spaced-repetition review (Again / Hard / Good / Easy) with keyboard shortcuts
- Optional AI: model answers, and likely questions generated from a pasted job description

**Account**
- Real password reset by email, change password (signs out other devices), delete account
- Full data export as JSON or CSV
- Light/dark mode without a flash on load, mobile layout with bottom navigation

## Tech stack

- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, TanStack Query, Recharts, Lucide icons
- **Backend:** Node.js, Express, Mongoose 9
- **Database:** MongoDB
- **Validation:** zod schemas shared by client and server (`shared/`)
- **AI (optional):** Claude via the Anthropic SDK
- **Email (optional):** Resend
- **Tests:** Vitest, Supertest, mongodb-memory-server, Testing Library

## Project structure

```text
intervyuh/
├── client/                 React app (Vite)
│   └── src/
│       ├── components/     Reusable UI (Button, Modal, InterviewForm, AnalysisCard, ...)
│       ├── pages/          Route-level pages (lazy-loaded)
│       ├── layouts/        AppLayout (navigation) and AuthLayout
│       ├── context/        Auth and theme providers
│       ├── hooks/          TanStack Query hooks, drafts, debouncing
│       ├── services/       API client wrappers
│       ├── lib/            Query client, shared-schema bridge
│       └── utils/          Constants, date formatting (UTC-safe), CSV export
├── server/                 Express API
│   ├── config/             Environment validation, MongoDB connection
│   ├── controllers/
│   ├── models/             User, Interview, Application, Question
│   ├── routes/
│   ├── middleware/         Auth (JWT), rate limits, error handling
│   ├── services/           Insights, keyword analyzer, AI, spaced repetition, mailer, migrations
│   ├── scripts/            seed.js, dev-memory.js
│   └── tests/
├── shared/                 Constants and zod schemas used by both sides
├── .github/workflows/ci.yml
├── .env.example
└── README.md
```

## Local setup

Requires Node.js 20.19 or newer.

### Quick start (no database needed)

```bash
cd server
npm install
npm run dev:memory
```

This runs the API against a throwaway in-memory MongoDB with the demo data loaded. Then start the client (step 3 below) and log in with `demo@intervyuh.app` / `demo1234`. Everything resets when the server stops.

### 1. Database

Use a local MongoDB or a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, and copy the connection string.

### 2. Backend

```bash
cd server
npm install
cp ../.env.example .env
```

Edit `server/.env` and set at least `MONGODB_URI` and `JWT_SECRET` (32+ random characters). Then:

```bash
npm run dev
```

The API runs on `http://localhost:5000`. On startup it validates its configuration and runs small, idempotent data migrations.

Seed demo data (a demo user with 5 real interview records and one sample upcoming interview; safe to re-run):

```bash
npm run seed
```

### 3. Frontend

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

The app runs on `http://localhost:5173` and expects the API at `http://localhost:5000/api` (configurable via `VITE_API_URL`).

### Tests

```bash
cd server && npm test     # API tests against an in-memory MongoDB
cd client && npm test     # component and utility tests (run in a US timezone to catch date bugs)
cd client && npm run lint
```

CI runs all of these plus a production build on every push and pull request.

## Environment variables

**`server/.env`** (copy from the root `.env.example`):

| Variable | Description |
| --- | --- |
| `PORT` | API port (default 5000) |
| `NODE_ENV` | `development` or `production` |
| `MONGODB_URI` | MongoDB connection string (required) |
| `MONGODB_DNS_SERVERS` | Optional DNS servers for `mongodb+srv://` lookups; public DNS is only used as a fallback by default |
| `JWT_SECRET` | Secret used to sign tokens, at least 32 characters (required; the server refuses weak values in production) |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `CLIENT_URL` | Allowed frontend origin(s) for CORS, comma-separated |
| `APP_URL` | Base URL used in emailed links (defaults to the first `CLIENT_URL`) |
| `TRUST_PROXY` | Number of proxies in front of the API, so rate limits see real visitor IPs (defaults to 1 in production) |
| `RESEND_API_KEY` | Enables password reset emails via [Resend](https://resend.com). Without it, links are logged in development and reset is off in production |
| `EMAIL_FROM` | Sender address for emails |
| `ANTHROPIC_API_KEY` | Enables the AI features |
| `AI_ENABLED` | `false` keeps AI off even with a key; `true` turns it on with other Anthropic credentials (e.g. `ant auth login`) |
| `AI_MODEL` | Claude model to use (default `claude-opus-5-5`) |
| `DISABLE_RATE_LIMIT` | `true` turns off rate limiting (tests and local load testing only) |

**`client/.env`:**

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Base URL of the API, e.g. `http://localhost:5000/api` |

## AI features

AI is optional; everything works without it. With `ANTHROPIC_API_KEY` set:

- Each reflection is analysed in the background into a summary, strengths, and categorised weaknesses with evidence. The interview page shows "Claude is reading your reflection…" and updates when it's done. Unchanged reflections aren't re-analysed.
- Questions in the bank can get a model answer with key points.
- Pasting a job description on an application page lets Claude suggest likely questions, which are added to the bank.

User-written text is passed to the model as data, never as instructions. Requests use server-side refusal fallbacks, and AI endpoints are rate limited per user (40 requests per hour).

## API overview

All routes except register/login/password reset require `Authorization: Bearer <token>`. Every record is scoped to the authenticated user.

```text
GET    /api/health
GET    /api/config                          Feature flags: { aiEnabled, emailMode }

POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/forgot-password            Always answers the same way, so it can't reveal accounts
POST   /api/auth/reset-password             Token from the emailed link; returns a new session
GET    /api/auth/me
PATCH  /api/auth/me                         Update name
PUT    /api/auth/password                   Change password (signs out other sessions)
DELETE /api/auth/me                         Delete account and all data (password required)

GET    /api/interviews                      ?page=&limit=&search=&status=&result=&round=&applicationId=&sort=
POST   /api/interviews
GET    /api/interviews/:id                  Interview, detected weaknesses, linked questions
PUT    /api/interviews/:id
DELETE /api/interviews/:id
PUT    /api/interviews/:id/checklist        { item, done }
POST   /api/interviews/:id/analyze          Re-run the AI analysis

GET    /api/applications
GET    /api/applications/:id                Rounds, job description, questions
PATCH  /api/applications/:id                { jobDescription }
POST   /api/applications/:id/prep-questions Generate questions from the job description (AI)

GET    /api/questions                       ?source=&applicationId=&due=true
POST   /api/questions
PATCH  /api/questions/:id
DELETE /api/questions/:id
POST   /api/questions/:id/review            { grade: again | hard | good | easy }
POST   /api/questions/:id/model-answer      (AI)

GET    /api/insights
GET    /api/export                          Everything, as JSON
```

## Deployment

- **Backend:** deploy `server/` to any Node host (Render, Railway, Fly.io). Set a production `MONGODB_URI`, a strong `JWT_SECRET`, `CLIENT_URL` (your frontend origin), and optionally `RESEND_API_KEY` / `ANTHROPIC_API_KEY`.
- **Frontend:** deploy `client/` to a static host (Vercel, Netlify) with `VITE_API_URL` set to your API's `/api` URL.
- Both apps import from `shared/`, so the host must have the whole repository available during the build (the default on Vercel and Render when you set a root directory).

## Known limitations

- The login token is stored in `localStorage`. That's simple and works across domains, but an XSS bug could read it; moving to an httpOnly cookie would need the API and client on the same site.
- AI analysis runs in the API process. If the server restarts mid-analysis, the interview is marked as failed on startup and can be retried with one click.
