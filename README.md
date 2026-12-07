# StudyVerse AI — *Upload. Understand. Master.*

StudyVerse AI is a full-stack AI-powered educational SaaS platform built with **React**, **TypeScript**, **Tailwind CSS**, **Express**, and **Google Gemini**. It transforms study materials—PDFs, PowerPoint decks, Word documents, handwritten notes, YouTube lectures, and pasted text—into structured notes, flashcards, interactive mind maps, mock exams, AI-evaluated answers, and guided tutoring.

---

## Core Features

### Content Ingestion & OCR
- **Smart Content Import (`/workspace`)**: Extracts text from `PDF`, `PPT`/`PPTX`, `DOC`/`DOCX`, `TXT`, plain text, and `YouTube` captions (with fallback transcript paste and scanned-PDF OCR detection).
- **Handwritten Notes Scanner (`/handwritten-scanner`)**: Upload photos of handwritten notes to extract legible text using Gemini Vision OCR and convert them into organized study material.

### AI Study Workspace & Exam Mastery
- **AI Smart Notes (`/notes`)**: 5 tailored generation modes (`Quick`, `Detailed`, `Beginner-Friendly`, `Exam-Ready`, `Last-Minute Revision`) with inline editing, section regeneration, `.md` download, and print-to-PDF export.
- **Interactive Flashcards (`/flashcards`)**: 3D flip cards, shuffle controls, mastery filtering, and spaced-review progress tracking.
- **Quiz Generator (`/quiz`)**: Configurable MCQs with instant feedback and detailed topic explanations.
- **Mock Exam Simulator (`/exam-simulator`)**: Timed full-exam environment with question palette, mark-for-review, and post-exam score breakdown.
- **Exam Revision Sheets (`/revision`)**: One-click printable high-yield cheat sheets.
- **Previous Paper Analyzer (`/paper-analyzer`)**: Upload past question papers and syllabus topics to spot recurring themes and generate realistic practice papers without false exam guarantees.
- **AI Answer Evaluator (`/answer-evaluator`)**: Rubric-graded evaluation of written student answers highlighting accuracy, missing key points, structure, and estimated marks.

### Interactive Tutoring, Collaboration & Focus
- **Grounded AI Tutor (`/tutor`)**: Conversational Q&A in **English**, **Hindi**, and **Marathi** with source-grounded context retrieval.
- **AI Voice Teacher (`/voice-teacher`)**: Spoken question-and-answer explanations using Web Speech APIs + Gemini responses.
- **Interactive Mind Maps (`/mind-maps`)**: Zoomable, collapsible concept graphs built with React Flow (`@xyflow/react`) and PNG export (`html-to-image`).
- **Collaborative Study Rooms (`/rooms`)**: Create or join shared rooms by code, share study materials, discuss in room chat, and compete on shared quizzes.
- **STUDYVERSE Focus Music & Pomodoro Timer**: Persistent floating mini/expanded audio player across all routes featuring 6 categories (Lo-fi, Rain Ambience, Peaceful Piano, Nature Sounds, White Noise, Deep Focus Ambient) powered by original lossless `.wav` audio files (`client/public/audio/`) and an integrated 25/5 Pomodoro timer (OFF by default, never autoplays).
- **STUDY BUDDY Companion**: Animated interactive mascot with show/hide controls, walking/sitting/reading/sleeping/thinking/waving/dancing/celebrating states, reaction triggers, custom settings, and an inline Gemini-powered Buddy panel.

### Progress, Analytics & Preferences
- **Dashboard (`/dashboard`) & Analytics (`/analytics`)**: Real topic accuracy charts (Recharts), weakness detection, XP, levels, streaks, and badges persisted locally in IndexedDB (`idb`).
- **AI Study Planner (`/planner`), History (`/history`), Profile (`/profile`), & Settings (`/settings`)**: Responsive SaaS shell supporting both Light and Midnight Dark modes.

---

## Tech Stack

- **Frontend (`client/`)**: React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router 7, Framer Motion, Lucide React, Recharts, React Flow (`@xyflow/react`), IndexedDB (`idb`).
- **Backend (`server/`)**: Node.js, Express 4, TypeScript, Google GenAI SDK (`@google/genai`), Zod validation, Multer (in-memory uploads), Helmet, CORS, `express-rate-limit`, `pdf-parse`, `mammoth`, `jszip`, `youtube-transcript`.
- **Deployment Ready**: Includes multi-stage `Dockerfile`, `.dockerignore`, and `railway.json` configuration.

---

## Security Architecture

- `GEMINI_API_KEY` is stored **strictly on the backend server** via environment variables (`.env` locally, platform secrets in production) — it is never bundled into frontend code or committed to Git.
- Website visitors are never asked for API keys.
- All AI endpoints validate payloads with **Zod** and enforce per-IP rate limiting (`express-rate-limit`) behind proxy headers (`trust proxy`).

---

## Project Structure

```text
studyverse-ai/
├── client/                 # React + Vite + Tailwind frontend
│   ├── public/audio/       # Royalty-free WAV focus music tracks
│   └── src/                # Pages, components, context stores, IndexedDB & API client
├── server/                 # Express + TypeScript backend & Gemini integration
│   └── src/                # Routes (/api/ai, /api/materials, /api/rooms), extractors, middleware
├── Dockerfile              # Multi-stage production container build
├── railway.json            # Railway deployment & /api/health config
├── .env.example            # Template for backend environment variables
└── package.json            # Monorepo workspace scripts
```

---

## Local Setup

### Prerequisites
- Node.js **20+** (recommended **22.x**) and npm
- A Google Gemini API key from [Google AI Studio](https://aistudio.google.com/)

### 1. Install Dependencies
From the repository root:
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` in the repository root and set your own `GEMINI_API_KEY`:
```bash
cp .env.example .env
```

```env
PORT=3001
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_FALLBACK_MODELS=gemini-3.6-flash,gemini-3.5-flash,gemini-2.0-flash,gemini-2.0-flash-lite
```

> **Security note:** Never commit `.env` or any file containing real API keys. `.gitignore` excludes all `.env*` files except `.env.example`.

### 3. Run in Development Mode
Starts the Express backend (`http://localhost:3001`) and Vite frontend (`http://localhost:5173`) concurrently:
```bash
npm run dev
```

### 4. Typecheck & Production Build
```bash
npm run typecheck
npm run build
npm start
```
In production, the Express server binds `0.0.0.0:$PORT`, serves the built `client/dist` bundle alongside `/api/*`, and exposes `GET /api/health` for health checks.

---

## Testing, Coverage & Linting

Automated tests cover server unit logic, API & database/room integration (`supertest`), React components/validation (`vitest` + `@testing-library/react`), and browser workflows (`Playwright`), alongside ESLint + `jsx-a11y` checks:

```bash
npm run lint              # ESLint + React Hooks + jsx-a11y accessibility audit
npm run test:unit         # Server unit tests + client unit & component tests
npm run test:integration  # Express API & Study Rooms integration suite
npm test                  # All server and client Vitest suites
npm run test:coverage     # Full V8 coverage report (statements, branches, functions, lines)
npm run test:e2e          # Playwright Chromium end-to-end user workflows
```

---

## Security & Deployment (Vercel)

- **Server-side Gemini Gateway:** All Google Gemini API requests run exclusively inside `server/src/services/gemini.ts` and `api/index.mjs`; secrets are read from deployment environment variables (`GEMINI_API_KEY`) and scrubbed from error payloads via `redactSecrets()`.
- **Failover Resilience:** Transient `503 UNAVAILABLE` responses automatically fail over across configured Gemini fallback models (`GEMINI_FALLBACK_MODELS`).
- **Headers, CORS & Upload Validation:** `vercel.json` enforces `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`. Uploaded PDFs, DOCX, PPTX, and OCR images verify magic-byte signatures, YouTube URLs enforce an explicit hostname allowlist, and `/api/*` endpoints apply `express-rate-limit` and Zod schema validation.
- **Deploy to Vercel:** Link the project (`vercel link`), configure `GEMINI_API_KEY`, `GEMINI_MODEL`, and `NODE_ENV=production` in Vercel Environment Variables, then run `vercel --prod`.
