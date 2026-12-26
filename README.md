# Krikbuzz Live — Real-Time Cricket Match Centre with AI

Krikbuzz Live is a production-grade, real-time cricket match centre powered by Next.js 16, Express, TypeScript, native WebSockets (`ws`), MongoDB/Mongoose, and Google Gemini AI.

## Features

- **Always-Live Demo Match (`demo`)**: Singleton cricket delivery simulator generating realistic deliveries every 3 seconds indefinitely (dots, 1s, 2s, 3s, 4s, 6s, wickets, wides, no-balls, strike rotation, over rollovers, innings transitions, and continuous match cycles with strictly increasing sequence numbers).
- **WebSocket Real-Time Engine (`/ws?matchId=<id>&since=<seq>`)**: Standard RFC 6455 WebSocket stream broadcasting persisted deliveries (`type: "ball"`, integer `seq`), missed-ball recovery in strict sequence order on reconnect, and zero duplicate delivery.
- **Over Run Predictions & Auto-Scoring**: Fans predict upcoming overs (`0-5`, `6-10`, `11+`) before the over starts. Predictions lock atomically when the first ball of the over is bowled, prevent duplicate submissions via MongoDB compound unique indexes, score automatically when the over concludes (`10` pts exact, `3` pts adjacent, `0` pts miss), and update the live leaderboard.
- **AI-Moderated Live Fan Chat**: Authenticated fan chat capped at 5 messages per 10 seconds per user, screened by Google Gemini moderation with a strict safety fallback (rejecting abuse with HTTP `422`).
- **AI Broadcast Commentary & Innings Highlights**: Asynchronous per-ball commentary generated strictly from ball telemetry without blocking scoreboard updates, plus 3-bullet innings highlights on completion.
- **Ask the Match AI**: Grounded Q&A assistant that queries stored MongoDB match and ball statistics before answering and refuses to invent missing data.
- **JWT Auth & Role-Based Access**: Bcrypt password hashing, server-enforced `fan`/`admin` roles (`ADMIN_EMAIL` check, ignoring client role tampering), and admin-only simulation controls (`POST /api/matches/:id/simulate`).

## Repository Structure

```text
krikbuzz/
├── backend/                 # Express + TypeScript + Mongoose + WebSocket + Gemini AI
│   ├── src/
│   │   ├── config/
│   │   ├── db/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── app.ts
│   │   └── server.ts
│   └── tests/api.test.ts    # Automated integration & WebSocket test suite
├── frontend/                # Next.js 16 + Tailwind CSS + Framer Motion + Lucide
│   └── src/
├── render.yaml              # Render Web Service deployment config (backend)
└── .env.example             # Root environment template
```

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Example |
|---|---|---|
| `PORT` | HTTP/WebSocket listen port | `5000` |
| `MONGODB_URI` | MongoDB Atlas or local connection string | `mongodb+srv://...` |
| `JWT_SECRET` | Secret key for signing JWT auth tokens | `your-random-secret` |
| `GEMINI_API_KEY` | Google Gemini API key for AI commentary, chat moderation, Ask the Match | `AIza...` |
| `CLIENT_URL` | Allowed frontend origin for CORS | `https://krikbuzz-live-seven-gamma.vercel.app` |
| `ADMIN_EMAIL` | Email(s) granted `admin` role at signup (comma-separated supported) | `admin@krikbuzz.live` |

### Frontend (`frontend/.env.local`)

| Variable | Description | Example |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Backend REST API base URL | `https://krikbuzz-live-backend.onrender.com` |
| `NEXT_PUBLIC_WS_URL` | Backend WebSocket base URL | `wss://krikbuzz-live-backend.onrender.com` |

## Local Setup

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Configure environment files:
   - Copy `backend/.env.example` to `backend/.env` and fill in `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, and `ADMIN_EMAIL`.
   - Copy `frontend/.env.example` to `frontend/.env.local`.
3. Run development servers:
   ```bash
   # Terminal 1 (Backend + Live Simulator + WS)
   npm run dev:backend

   # Terminal 2 (Next.js 16 Frontend)
   npm run dev:frontend
   ```
4. Run automated backend tests and production builds:
   ```bash
   npm run test:backend
   npm run build
   ```

## Deployment Guide

### 1. Database (MongoDB Atlas)
- Create a MongoDB Atlas cluster, allow network access (`0.0.0.0/0` for Render or specific egress IPs), and copy the `MONGODB_URI` connection string.

### 2. Backend (Render)
- Create a Web Service connected to this GitHub repository (or use `render.yaml`).
- Set **Root Directory** to `backend`.
- **Build Command**: `npm install && npm run build`
- **Start Command**: `npm start`
- Configure environment variables: `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `CLIENT_URL` (your Vercel URL), `ADMIN_EMAIL`, `PORT`.
- WebSocket endpoint `/ws?matchId=<id>&since=<seq>` works natively over `wss://` on Render.

### 3. Frontend (Vercel)
- Import this GitHub repository in Vercel.
- Set **Root Directory** to `frontend`.
- Configure `NEXT_PUBLIC_API_URL` (`https://<your-render-service>.onrender.com`) and `NEXT_PUBLIC_WS_URL` (`wss://<your-render-service>.onrender.com`).
- Deploy.
