# FlowBoard — Trello-Style Project Management Tool

A full-stack Kanban project management web app built with **Python FastAPI** (service-based backend), **React + Vite + Tailwind CSS** (frontend), **Neon PostgreSQL / SQLite**, **Role-Based Access Control** (`owner` / `member` / `viewer`), and **AI Board Summaries**.

## Features
- **Boards, Lists & Cards**: Create/rename/delete boards, lists, and cards with full persistence.
- **Drag-and-Drop**: Smooth card reordering within lists, cross-list card movement, and list reordering via `@hello-pangea/dnd` backed by atomic `0..N-1` server re-indexing.
- **Role-Based Access Control (RBAC)**:
  - `viewer`: Read-only access to boards, lists, cards, members, and cached AI summaries.
  - `member`: Full list/card editing, drag-and-drop, and AI summary generation.
  - `owner`: Everything `member` can do plus board rename/delete and member invite/role-change/removal (with last-owner protection).
- **AI Board Summary**: Strictly scoped to the active board's lists and cards, with OpenAI-compatible LLM integration and a resilient deterministic fallback when no API key is configured or an upstream call fails.
- **One-Click Demo Role Switcher**: Instantly test `owner@demo.com`, `member@demo.com`, and `viewer@demo.com` (`demo1234`) on the pre-seeded `"Product Launch Q2"` board.

## Project Structure
- `backend/`: FastAPI service (`core/`, `models/`, `schemas/`, `services/`, `api/routers/`) managed with `uv`.
- `frontend/`: React + Vite SPA (`src/api/`, `src/context/`, `src/components/`).

## Local Development

### Backend (FastAPI + uv)
```bash
cd backend
cp .env.example .env
uv sync
uv run uvicorn app.main:app --reload --port 8000
```
Run backend tests:
```bash
cd backend
uv run pytest -v
```

### Frontend (React + Vite)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

## Free Deployment (Neon + Render + Vercel)
1. **Database (Neon)**: Create a free PostgreSQL project on Neon and copy the `DATABASE_URL` (`?sslmode=require`).
2. **Backend (Render)**: Deploy `backend/` as a Web Service (`render.yaml`) with `DATABASE_URL`, `SECRET_KEY`, `CORS_ORIGINS` (your Vercel URL), and optional `LLM_API_KEY`.
3. **Frontend (Vercel)**: Deploy `frontend/` (root directory `frontend`, `vercel.json` included) with `VITE_API_URL` set to your Render backend URL.
