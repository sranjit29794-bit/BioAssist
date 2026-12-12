# BioAssist AI — Deployment Guide (Netlify Frontend + Railway Backend + Supabase pgvector)

> **Vector Store Note:** Local ChromaDB persistence (`chromadb`, `CHROMA_DIR`, `chroma_data/`) has been replaced by **Supabase PostgreSQL `pgvector`** (`knowledge_chunks` table with 384-dimensional `all-MiniLM-L6-v2` embeddings, HNSW cosine index, and `public.match_knowledge_chunks` SQL function via Alembic migration `0007_pgvector_knowledge_chunks`). Use `backend/scripts/reindex.py` if you ever need to rebuild `knowledge_chunks` in `pgvector` from stored manual PDFs.

---

## Architecture Overview

| Component | Host | Configuration |
| --- | --- | --- |
| Frontend (TanStack Start SSR) | **Netlify** | Root `netlify.toml` (`base = "frontend"`, `command = "npm run build"`, `publish = "dist/client"`) + `@netlify/vite-plugin-tanstack-start` in `frontend/vite.config.js` |
| Backend API (FastAPI + PyTorch + PaddleOCR) | **Railway** (Default Railpack Builder) | Service Root Directory `backend/`, configured via `backend/railway.json`, `backend/railpack.json`, and `backend/.python-version` (`3.13.7`) |
| Relational + Vector DB | **Supabase PostgreSQL** | Server-side only via `DATABASE_URL` (`pgvector`, RLS enabled with zero anon policies) |
| Uploaded Files & Model Caches | **Railway Volume** (`/data`) | Mount one persistent volume at `/data`; point `UPLOAD_DIR=/data/uploads`, `HF_HOME=/data/cache/huggingface`, and `PADDLE_PDX_CACHE_HOME=/data/cache/paddlex` |
| Product Videos (Optional) | **Supabase Storage** or **Railway Volume** | Uses server-side `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` if set; otherwise streams from `UPLOAD_DIR` |

---

## 1. Environment Variables

### A. Railway Backend Service Variables

Set these in **Railway -> Service -> Variables** (never commit `.env` files or secrets):

| Variable | Required | Purpose & Format |
| --- | --- | --- |
| `ENV` | **Yes** | `production` *(enforces strict startup security checks)* |
| `DATABASE_URL` | **Yes** | `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require` *(use Supabase session pooler port `5432` so Alembic DDL and pgvector work reliably)* |
| `JWT_SECRET` | **Yes** | Random HS256 secret `>= 32` characters (`openssl rand -hex 32`) |
| `FRONTEND_ORIGINS` | **Yes** | Comma-separated exact Netlify origins, e.g. `https://<your-site>.netlify.app` *(cannot contain `*`, `localhost`, or `127.0.0.1` when `ENV=production`)* |
| `GEMINI_API_KEY` | **Yes** | Server-side Google Gemini API key *(never put in `VITE_*`)* |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` |
| `UPLOAD_DIR` | **Yes** | `/data/uploads` *(created automatically at startup inside the `/data` volume)* |
| `HF_HOME` | **Recommended** | `/data/cache/huggingface` *(persists downloaded `all-MiniLM-L6-v2` weights on `/data`)* |
| `PADDLE_PDX_CACHE_HOME` | **Recommended** | `/data/cache/paddlex` *(persists downloaded PaddleOCR/PaddleX models on `/data`)* |
| `STORAGE_BACKEND` | No | `local` |
| `RETRIEVER_BACKEND` | No | `real` |
| `OCR_BACKEND` | No | `real` |
| `RETRIEVAL_MIN_SCORE` | No | `0.40` |
| `RAG_TOP_K` | No | `8` |
| `RAG_CONTEXT_MAX_CHARS` | No | `12000` |
| `OCR_DISABLE_MODEL_SOURCE_CHECK` | No | `true` |
| `SUPABASE_URL` | Optional | `https://<project-ref>.supabase.co` *(only if storing product videos in Supabase Storage)* |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional | Server-side service role key *(never expose in `VITE_*`)* |
| `SUPABASE_VIDEO_BUCKET` | Optional | `product-videos` *(private bucket)* |

> **Startup Safety:** With `ENV=production`, FastAPI refuses to boot if `JWT_SECRET` is weak or placeholder (`< 32` chars), if `FRONTEND_ORIGINS` is empty or contains `*`, `localhost`, or `127.0.0.1`, or if `DATABASE_URL` is missing, SQLite, or placeholder.
> **Non-blocking Model Downloads:** `HF_HOME` and `PADDLE_PDX_CACHE_HOME` directories are created on startup and `all-MiniLM-L6-v2` / PaddleOCR preload runs in background daemon threads (`lifespan` never blocks `/api/health`).
> **Missing Manual Recovery:** On startup, any `knowledge_documents` row with `status = "indexed"` whose PDF file under `UPLOAD_DIR` or `pgvector` rows in `knowledge_chunks` are missing is marked `failed` with `"Re-upload required"`.

### B. Netlify Frontend Build Variables

Set these in **Netlify -> Site configuration -> Environment variables** (injected at Vite build time):

| Variable | Required | Value |
| --- | --- | --- |
| `VITE_API_BASE_URL` | **Yes** | `https://<your-railway-domain>/api` |
| `VITE_USE_MOCK` | **Yes** | `false` |

Never place `GEMINI_API_KEY`, `DATABASE_URL`, `JWT_SECRET`, or `SUPABASE_SERVICE_ROLE_KEY` in any `VITE_*` variable.

---

## 2. Exact Order of Deployment Steps

1. **Prepare Supabase PostgreSQL**
   - Obtain the **Session Pooler** connection URI (port `5432`, `?sslmode=require`).
   - Confirm `alembic upgrade head` can run cleanly (`0001` through `0007_pgvector_knowledge_chunks` enable `vector`, create `knowledge_chunks` with HNSW index, keep RLS enabled with zero anon policies, and define `public.match_knowledge_chunks`).

2. **Deploy Backend on Railway (Default Railpack Builder)**
   - Connect this repository in Railway and set the service **Root Directory** to `backend`.
   - Keep **Builder** on Railway's default (**Railpack**). Railway reads:
     - `backend/.python-version` -> pins Python `3.13.7` (matching `backend/venv`).
     - `backend/railpack.json` -> extends runtime apt packages with `libgomp1`, `libglib2.0-0`, and `libgl1` for OpenCV/PaddleOCR.
     - `backend/railway.json` -> sets `preDeployCommand: ["alembic upgrade head"]`, `startCommand: "uvicorn app.main:app --host 0.0.0.0 --port $PORT"`, `healthcheckPath: "/api/health"`, `restartPolicyType: "ON_FAILURE"`.
   - Attach **one Railway Persistent Volume** mounted at:
     ```text
     /data
     ```
   - Set all Railway environment variables from Section 1A (`ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `GEMINI_API_KEY`, `UPLOAD_DIR=/data/uploads`, `HF_HOME=/data/cache/huggingface`, `PADDLE_PDX_CACHE_HOME=/data/cache/paddlex`, and a placeholder `https://placeholder.netlify.app` for `FRONTEND_ORIGINS` until Netlify issues the real domain).
   - Keep **1 replica** (single `uvicorn` process) so background ingestion jobs, rate limiting, and in-memory singletons stay consistent without duplicating model memory.
   - Deploy and confirm `GET https://<your-railway-domain>/api/health` returns `{"status": "ok", "database": "connected"}`.

3. **Create Initial Production Admin Account**
   - `scripts/seed.py` refuses to create demo accounts when `ENV=production` (unless `ALLOW_DEMO_SEED=1`).
   - Run the one-off admin creation script in Railway (`railway run` / service shell):
     ```bash
     ADMIN_EMAIL=admin@yourdomain.com ADMIN_PASSWORD='<strong-12+-char-password>' python scripts/create_admin.py
     ```

4. **Deploy Frontend on Netlify (TanStack Start SSR)**
   - Connect the repository in Netlify. Root `netlify.toml` configures:
     - Base directory: `frontend`
     - Build command: `npm run build`
     - Publish directory: `dist/client`
   - `@netlify/vite-plugin-tanstack-start` generates `.netlify/v1/functions/netlify-vite-plugin.mjs` with a `"/*"` SSR handler (`preferStatic: true`), so refreshing deep links such as `/app/chat` or `/admin/knowledge` renders properly without extra redirect rules.
   - Set Netlify build environment variables `VITE_API_BASE_URL=https://<your-railway-domain>/api` and `VITE_USE_MOCK=false`, then trigger a deploy.

5. **Finalize CORS & Smoke Test**
   - Copy the issued Netlify URL (`https://<your-site>.netlify.app`) into Railway `FRONTEND_ORIGINS` (comma-separated if adding a custom domain later) and redeploy/restart Railway.
   - Sign in on Netlify with `ADMIN_EMAIL`, create products / upload manuals (re-upload if recovering old records whose files are absent on `/data/uploads`), and verify chat retrieval, document OCR verification, and file downloads.
