# PITCHPULSE — Real-Time Cricket Match Centre with AI

> **Every Ball. Every Moment. Every Emotion.**

PITCHPULSE (Krikbuzz Live) is a production, real-time cricket match centre powered by Next.js 16, Express, TypeScript, native WebSockets (`ws`), MongoDB Atlas, and the Google Gemini API.

## Live Deployments & Links

| Resource | URL / Endpoint |
|---|---|
| **Live Web App (Vercel)** | https://krikbuzz-live-seven-gamma.vercel.app |
| **Live Match Centre (`demo`)** | https://krikbuzz-live-seven-gamma.vercel.app/matches/demo |
| **Backend API Base (Render)** | https://krikbuzz-1-10o2.onrender.com |
| **Backend Health Check** | https://krikbuzz-1-10o2.onrender.com/api/health |
| **Live WebSocket Stream** | `wss://krikbuzz-1-10o2.onrender.com/ws?matchId=demo&since=0` |
| **GitHub Repository** | https://github.com/kananiyashvi180-svg/krikbuzz |

> **Note:** The Render backend runs on the Free ($0) tier, which spins down after ~15 minutes of inactivity. The first request after an idle period may take ~30–50 seconds to wake the server, after which the 3-second delivery simulator and WebSocket stream run continuously.

---

## Core Features

- **Always-Live Demo Match (`demo`)**: Singleton cricket simulator generating realistic deliveries every 3 seconds indefinitely (dots, 1s, 2s, 3s, 4s, 6s, wickets, wides, no-balls, strike rotation, over rollovers, innings transitions, and continuous match cycles with strictly increasing sequence numbers).
- **WebSocket Real-Time Engine (`/ws?matchId=<id>&since=<seq>`)**: Standard RFC 6455 WebSocket endpoint delivering persisted ball events (`type: "ball"`, integer `seq`), strict-order missed-ball replay on reconnect, duplicate prevention, and origin validation.
- **Over Run Predictions & Live Leaderboard**: Authenticated fans predict upcoming overs (`0-5`, `6-10`, `11+`) before the over starts. Predictions lock atomically when the over begins, enforce one prediction per fan per over via MongoDB indexes, score automatically when the over ends (`10` pts exact, `3` pts adjacent, `0` pts miss), and update global and match leaderboards.
- **AI-Moderated Live Fan Chat**: Match-specific real-time fan chat limited to 5 messages per 10 seconds per user (`HTTP 429`), moderated asynchronously via Google Gemini with a safe rule-based fallback rejecting abusive messages (`HTTP 422`).
- **AI Broadcast Commentary & Innings Highlights**: Asynchronous per-delivery commentary grounded strictly in delivery telemetry without blocking scoreboard updates, plus 3-bullet innings highlights upon innings completion.
- **Ask the Match AI**: Match intelligence assistant that reads stored MongoDB match stats, player totals, and innings summaries before answering and refuses to invent missing data.
- **JWT Auth & Server-Enforced Roles**: Bcrypt password hashing, JWT authentication, and server-derived `fan`/`admin` authorization (`ADMIN_EMAIL` check, ignoring client-supplied role fields).

---

## Technology Stack

- **Frontend:** Next.js 16, React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React (hosted on **Vercel**)
- **Backend:** Node.js, Express.js, TypeScript, Native WebSockets (`ws`), JWT (`jsonwebtoken`), `bcryptjs` (hosted on **Render**)
- **Database:** MongoDB Atlas + Mongoose (`User`, `Match`, `Ball`, `Prediction`, `ChatMessage`, `Commentary`)
- **AI:** Google Gemini API (`@google/genai`) with deterministic fallbacks

---

## Frontend Routes

| Route | Description |
|---|---|
| `/` | Home dashboard with live match hero banner, WSS status, recent balls, and featured fixtures |
| `/matches` | Live & upcoming matches directory |
| `/matches/demo` | Full Match Centre: scoreboard, batsman/bowler stats, recent overs, ball-by-ball + AI commentary, predictions, fan chat, and Ask AI |
| `/predictions` | Over prediction console & scoring breakdown |
| `/leaderboard` | Global & match prediction leaderboard |
| `/fan-zone` | Real-time AI-moderated fan chat lounge |
| `/ask-ai` | Dedicated Ask the Match AI assistant |
| `/login` | Fan/admin sign-in |
| `/signup` | New fan account registration |
| `/profile` | Authenticated profile, prediction points, and sign-out |

---

## Backend API & WebSocket Reference

| Method & Path | Auth | Description |
|---|---|---|
| `GET /api/health` | Public | Health check returning `{ "status": "ok" }` |
| `POST /api/auth/signup` | Public | Register user (`{ email, password, name }`), returns `{ token, user }` |
| `POST /api/auth/login` | Public | Authenticate user (`{ email, password }`), returns `{ token, user }` |
| `GET /api/auth/me` | JWT | Fetch current authenticated user profile |
| `POST /api/auth/logout` | Public | Stateless logout acknowledgment |
| `GET /api/matches` | Public | List matches with recent balls |
| `GET /api/matches/:id` | Public | Full match detail, recent balls, and AI commentary |
| `GET /api/matches/:id/balls?since=<seq>` | Public | Fetch ordered balls with `seq > since` (`{ balls: [...] }`) |
| `GET /api/matches/:id/predictions` | Optional | Current prediction window status & user predictions |
| `POST /api/matches/:id/predictions` | JWT | Submit over prediction (`{ innings, over, bucket }`) |
| `GET /api/matches/:id/leaderboard` | Public | Match prediction leaderboard |
| `GET /api/leaderboard` | Public | Global prediction leaderboard |
| `GET /api/matches/:id/chat` | Public | Recent approved chat messages for match |
| `POST /api/matches/:id/chat` | JWT | Post moderated fan chat message (`{ text }`) |
| `POST /api/matches/:id/ask` | Optional | Ask grounded match question (`{ question }`), returns `{ answer }` |
| `POST /api/matches/:id/simulate` | Admin JWT | Step/start/pause/reset match simulator |
| `WS /ws?matchId=<id>&since=<seq>` | Origin check | Real-time delivery stream & missed-ball replay |

---

## Repository Structure

```text
krikbuzz/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment getters & CORS/WS origin allowlist
│   │   ├── db/              # MongoDB Atlas connection setup
│   │   ├── middleware/      # JWT auth, admin guard, rate limiting, error handling
│   │   ├── models/          # User, Match, Ball, Prediction, ChatMessage, Commentary
│   │   ├── routes/          # authRoutes, healthRoutes, matchRoutes, leaderboardRoutes
│   │   ├── services/        # simulatorService, wsHub, predictionService, geminiService, matchStatsService
│   │   ├── app.ts           # Express app & CORS configuration
│   │   └── server.ts        # HTTP/WS bootstrap & production env checks
│   └── tests/api.test.ts    # Automated REST, auth, simulator, WS, chat & prediction tests
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js 16 App Router pages & metadata/icons
│   │   ├── components/      # Navbar, Scoreboard, MatchCentre, FanChat, AskAI, Predictions, etc.
│   │   ├── context/         # AuthContext
│   │   ├── hooks/           # useMatchSocket reconnecting WebSocket hook
│   │   └── lib/             # API client & formatting helpers
│   └── next.config.ts
├── render.yaml              # Render Free Web Service configuration (backend)
├── .env.example             # Placeholder environment template
└── package.json             # Workspace scripts
```

---

## Environment Variables

> Never commit real `.env` files or secrets to source control. Use placeholders in tracked templates.

### Backend (`backend/.env` or Render Dashboard)

| Variable | Description | Example |
|---|---|---|
| `PORT` | HTTP/WebSocket listen port (Render sets this automatically) | `5000` |
| `NODE_ENV` | Runtime environment (`production` enforces strict env & origin checks) | `production` |
| `MONGODB_URI` | MongoDB connection string (`/krikbuzz` database) | `mongodb+srv://<username>:<password>@<cluster>.mongodb.net/krikbuzz?retryWrites=true&w=majority` |
| `JWT_SECRET` | Strong random secret key for signing JWTs | `replace-with-a-strong-random-secret` |
| `GEMINI_API_KEY` | Google Gemini API key (get from https://aistudio.google.com/apikey) | `your-google-gemini-api-key` |
| `CLIENT_URL` | Allowed production frontend origin for CORS & WebSockets | `https://krikbuzz-live-seven-gamma.vercel.app` |
| `ADMIN_EMAIL` | Comma-separated email(s) assigned `admin` role at signup | `admin@pitchpulse.live` |

### Frontend (`frontend/.env.local` or Vercel Dashboard)

| Variable | Description | Production Value |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Backend REST API base URL (HTTPS in production, never localhost) | `https://krikbuzz-1-10o2.onrender.com` |
| `NEXT_PUBLIC_WS_URL` | Backend WebSocket base URL (`wss://` in production) | `wss://krikbuzz-1-10o2.onrender.com` |

---

## Local Setup & Verification

1. **Install all dependencies:**
   ```bash
   npm run install:all
   ```
2. **Create local environment files:**
   - Copy `backend/.env.example` to `backend/.env` and configure `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `CLIENT_URL`, and `ADMIN_EMAIL`.
   - Copy `frontend/.env.example` to `frontend/.env.local` (defaults to `http://localhost:5000` / `ws://localhost:5000`).
3. **Run development servers:**
   ```bash
   # Terminal 1 — Backend API + 3s Simulator + WebSocket server
   npm run dev:backend

   # Terminal 2 — Next.js 16 Frontend
   npm run dev:frontend
   ```
4. **Run tests, lint, and production builds:**
   ```bash
   npm run test:backend
   npm run lint:frontend
   npm run build
   ```

---

## Deployment Architecture

1. **Database — MongoDB Atlas:** Provision a cluster, allow network egress (`0.0.0.0/0` for Render dynamic IPs), and configure `MONGODB_URI`.
2. **Backend — Render (`render.yaml`):**
   - Root Directory: `backend`
   - Build Command: `npm install --include=dev && npm run build`
   - Start Command: `npm start`
   - Health Check Path: `/api/health`
   - Deployed Service: https://krikbuzz-1-10o2.onrender.com
3. **Frontend — Vercel:**
   - Root Directory: `frontend`
   - Framework Preset: `Next.js`
   - Configure `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_WS_URL`, then trigger a production deployment so client bundles embed the production backend URLs.
   - Deployed Site: https://krikbuzz-live-seven-gamma.vercel.app
