# AI Career Co-Pilot

**A multi-agent, RAG-powered job & skill-gap analyzer with an AI mock interview coach.**

AI Career Co-Pilot is an end-to-end career-prep platform. Upload a resume and a target job
description, and it tells you how well you match, exactly what skills you're missing, what to
study next, and — via a live spoken mock interview — how you actually come across as a
candidate. A LangGraph-based multi-agent pipeline (each agent owning one step: parsing,
scoring, skill-gap analysis, roadmap generation, content generation, interview coaching) hands
work off step by step to produce one coherent report instead of a pile of disconnected tools.

## Features

1. **Resume Analysis** — parses an uploaded PDF/DOCX resume into structured data (skills,
   experience, education, projects).
2. **Job Description Analysis** — extracts required skills, qualifications, and keywords from
   a pasted job description.
3. **ATS Compatibility Score & Job Match Score** — compares the two structured outputs and
   scores how well the resume fits the role.
4. **Skill Gap Analysis** — identifies missing skills/keywords, ranks them by importance, and
   can expand your top priority gaps into plain-language "what it is / why it matters / how to
   start learning it" explanations.
5. **Personalized 30/60/90-Day Roadmap** — a generated, on-demand learning plan.
6. **Resume Improvement Suggestions** — actionable, targeted rewrite suggestions.
7. **Cover Letter Generation** — a tailored cover letter for the target role.
8. **Project Recommendations** — portfolio project ideas relevant to the skill gaps.
9. **AI Mock Interview Coach** — a live, spoken mock interview: the AI asks tailored technical
   and behavioral questions out loud, you answer by speaking, and you get a scored report on
   content, communication, fluency, and confidence (see below for details).
10. **Personalized Career Dashboard** — all of the above in one place, with past
    analyses and interview sessions saved to your account.

## Architecture

Three-tier architecture with an AI orchestration layer in the middle:

- **Presentation Layer** — React (Vite) + Tailwind CSS single-page app.
- **Application Layer** — FastAPI backend: JWT authentication, file uploads, and REST
  endpoints that trigger the AI pipeline.
- **AI Orchestration Layer** — a LangGraph multi-agent pipeline; each agent has a single
  responsibility and passes structured output to the next:
  - `resume_parser` — structures the uploaded resume
  - `jd_analyzer` — structures the job description
  - `scoring` — computes ATS score and match score
  - `skill_gap` — identifies and ranks missing skills
  - `roadmap` — generates the 30/60/90-day plan (RAG-grounded)
  - `resume_suggestions` — generates resume improvement suggestions
  - `cover_letter` — generates a tailored cover letter
  - `project_recommendations` — generates project ideas
  - `interview_coach` — generates interview questions, scores each answer, and compiles the
    final interview report
- **Data Layer** — SQL database (SQLite for dev, Postgres-ready) for users, resumes, job
  descriptions, analysis reports, and interview sessions; ChromaDB as a vector store for RAG
  retrieval over resume/job-description/learning-resource content.

## Tech Stack

| Layer                    | Technology                                      |
| ------------------------- | ------------------------------------------------ |
| Frontend                 | React 18 (Vite), Tailwind CSS, React Router, Axios |
| Backend                  | Python, FastAPI                                 |
| Database                 | SQLite (dev) — swappable for PostgreSQL          |
| AI / LLM                 | Google Gemini API (`langchain-google-genai`)     |
| RAG Orchestration        | LangChain                                       |
| Vector Database          | ChromaDB                                        |
| Multi-Agent Framework    | LangGraph                                       |
| Authentication           | JWT (`python-jose`, `passlib`/`bcrypt`)          |
| File Processing          | PyMuPDF (PDF text extraction)                    |
| Speech (Mock Interview)  | Browser-native speech-to-text & text-to-speech (`webkitSpeechRecognition` / `SpeechSynthesis`) |
| Version Control          | Git & GitHub                                    |

> **Note on speech-to-text:** the interview module uses the browser's built-in speech
> recognition and speech synthesis APIs directly — there is no server-side Whisper transcription
> step and no separate speech API key required. This only works in **Chrome or Edge**; other
> browsers automatically fall back to a text-input box for answers.

## Project Structure

```
ai-career-copilot/
├── backend/
│   ├── app/
│   │   ├── agents/          # One file per LangGraph agent (parsing, scoring, roadmap, etc.)
│   │   ├── api/routes/      # auth, resumes, analysis, content, interview
│   │   ├── core/            # config (settings/env) and security (JWT, password hashing)
│   │   ├── db/              # SQLAlchemy models and database session
│   │   ├── schemas/         # Pydantic request/response models
│   │   ├── services/        # llm.py (Gemini calls), pdf_extract.py, vector_store.py (ChromaDB)
│   │   └── main.py          # FastAPI app entrypoint
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/              # Axios clients per feature area
    │   ├── components/       # Shared UI (score gauges, chips, cards) + route guards
    │   ├── context/          # AuthContext
    │   ├── hooks/            # useSpeechRecognition (mock interview)
    │   ├── pages/            # Login, Register, Dashboard, Analyze, Interview
    │   └── App.jsx
    └── package.json
```

## Database Schema (High Level)

- **users** — id, name, email, hashed_password, created_at
- **resumes** — id, user_id, file_path, parsed_json, uploaded_at
- **job_descriptions** — id, user_id, raw_text, parsed_json, created_at
- **analysis_reports** — id, user_id, resume_id, jd_id, ats_score, match_score,
  missing_skills_json, roadmap_json, resume_suggestions_json, cover_letter_text,
  project_recommendations_json, created_at
- **interview_sessions** — id, user_id, resume_id, jd_id, started_at, completed_at, status,
  questions_json, summary_json
- **interview_answers** — id, session_id, question, transcript, audio_path, scores_json

## API Endpoints

All routes are prefixed with `/api`.

| Area         | Method & Path                          | Purpose                                   |
| ------------ | --------------------------------------- | ------------------------------------------ |
| Auth         | `POST /auth/register`                   | Create an account, returns a JWT           |
| Auth         | `POST /auth/login`                      | Log in, returns a JWT                      |
| Auth         | `GET /auth/me`                          | Get the current authenticated user         |
| Resumes      | `POST /resumes/upload`                  | Upload & parse a resume (PDF/DOCX)         |
| Resumes      | `GET /resumes`                          | List the current user's uploaded resumes   |
| Job Descriptions | `POST /job-descriptions`            | Submit & parse a job description           |
| Job Descriptions | `GET /job-descriptions`             | List the current user's job descriptions   |
| Analysis     | `POST /analysis/run`                    | Run resume↔JD scoring + skill-gap analysis |
| Analysis     | `GET /analysis/{report_id}`             | Fetch one analysis report                  |
| Analysis     | `GET /analysis`                         | List the current user's analysis reports   |
| Content      | `POST /content/roadmap`                 | Generate the 30/60/90-day roadmap          |
| Content      | `POST /content/resume-suggestions`      | Generate resume improvement suggestions    |
| Content      | `POST /content/cover-letter`            | Generate a tailored cover letter           |
| Content      | `POST /content/project-recommendations` | Generate project ideas                     |
| Content      | `POST /content/skill-gap-explanations`  | Explain top missing skills in plain language |
| Interview    | `POST /interview/start`                 | Start a mock interview, generates questions |
| Interview    | `POST /interview/answer`                | Submit & score one answer                  |
| Interview    | `POST /interview/complete`              | Compile the final interview report         |
| Interview    | `GET /interview/{session_id}`           | Fetch one interview session                |
| Interview    | `GET /interview`                        | List the current user's interview sessions |
| Health       | `GET /health`                           | Service health check                       |

Interactive docs are also available at `http://localhost:8000/docs` once the backend is running.

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js 18+
- A Google Gemini API key ([aistudio.google.com](https://aistudio.google.com))

### 1. Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
```

Open `.env` and paste your key into `GEMINI_API_KEY=`, then start the server:

```bash
uvicorn app.main:app --reload --reload-dir app
```

The backend runs at `http://localhost:8000` (docs at `/docs`).

> **Windows note:** always include `--reload-dir app`. Without it, `uvicorn --reload` watches
> the entire `venv` folder and can enter an endless reload loop on Windows, interrupting
> requests mid-flight.

### 2. Frontend

In a new terminal:

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`.

### 3. Try it

1. Register an account and log in.
2. From the dashboard, upload a resume and paste a target job description, then run the
   analysis. You'll see the parsed resume, parsed job description, ATS/match scores, and the
   ranked skill-gap list load immediately.
3. In the skill-gap section, click **"Explain these skills"** to expand your top priority
   missing skills into plain-language cards (what it is, why the job wants it, how to start
   learning it).
4. Click through the **Roadmap**, **Resume Suggestions**, **Cover Letter**, and **Project
   Ideas** "Generate" buttons — each is generated on demand since each is its own LLM call.
5. Start a **mock interview** from the report or dashboard, choose how many questions
   (3/5/7), and answer out loud. You'll see a live transcript as you speak (Chrome/Edge only;
   other browsers fall back to typed answers). After the last question, you'll get a full
   report: overall scores, strengths, areas to improve, and a per-question breakdown.

### Environment Variables (`backend/.env`)

| Variable                     | Purpose                                              |
| ----------------------------- | ----------------------------------------------------- |
| `SECRET_KEY`                 | Signing key for JWTs — set to a long random string    |
| `ACCESS_TOKEN_EXPIRE_MINUTES`| JWT expiry in minutes                                 |
| `ENVIRONMENT`                | `development` / `production`                          |
| `DATABASE_URL`                | SQLAlchemy connection string (defaults to local SQLite) |
| `GEMINI_API_KEY`             | Your Google Gemini API key                             |
| `FRONTEND_ORIGIN`            | Allowed CORS origin for the frontend dev server       |

## How the Mock Interview Confidence Score Works

The confidence score isn't a pure AI guess — it blends two signals:

1. A **deterministic score** computed from your actual speaking pace (words per minute) and
   filler-word frequency ("um", "uh", "like", etc.), measured from the live transcript timing.
2. The **LLM's qualitative read** of hedging vs. assertive language in what you actually said.

The interview runs question-by-question (record → transcribe → analyze → next question) rather
than continuous real-time analysis mid-sentence — the same approach used by production
mock-interview products, and sufficient for meaningful, actionable feedback.

## Troubleshooting

- **`table analysis_reports has no column named ...`** — your local `career_copilot.db` was
  created before newer columns were added, and SQLite doesn't auto-migrate an existing file.
  Stop the backend, delete `backend/career_copilot.db`, and restart `uvicorn` — it recreates the
  DB with the current schema. This resets local test data, which is expected in development
  (use a migration tool such as Alembic before deploying to production).
- **`GEMINI_API_KEY is not set`** — add it to `backend/.env` and restart `uvicorn`.
- **Gemini rejects the API key (401)** — if your key starts with `AQ.` instead of `AIzaSy...`,
  this is a known issue affecting some newly issued Google AI Studio keys. Try generating a key
  from an existing Google Cloud project, or use a different Google account.
- **Gemini free-tier daily limit hit (429)** — the free tier caps requests per day per project.
  Each analysis run uses 2 requests (resume parse + JD parse); each on-demand "Generate" button
  and each interview question uses one more. Wait for the daily reset, use a second API key, or
  enable billing on the Google Cloud project for higher limits.
- **"This report is missing parsed resume/job data"** — you're generating roadmap/cover-letter/
  interview content for a report from before resume/JD parsing completed successfully. Re-run
  the analysis first.
- **"AI generation failed"** — the model's response wasn't valid JSON. Rare; try again.
- **No live transcript appears while speaking** — check the browser's mic permission for
  `localhost:5173` and confirm you're using Chrome or Edge.
- **Slow first request** — the first backend startup after `pip install` can take 10–20
  seconds; this is a normal one-time cost per restart.

## Future Scope

- Video-based interview analysis (facial expression / eye contact cues) alongside audio.
- Integration with live job-board APIs for real-time job recommendations.
- Browser extension for one-click resume-to-job matching directly on job portals.
- A peer / mentor review marketplace built on top of the same reports.


