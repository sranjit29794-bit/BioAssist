# BioAssist AI

A support and onboarding portal for Biorad Medisys distributors. Distributors ask product questions and get answers drawn from approved manuals, raise support tickets and upload compliance documents. Admins manage distributors, products, manuals, tickets and analytics.

## Features

**Distributor portal**

- AI chat that answers from product manuals, cites document and page, and declines when the documents don't cover the question
- Product catalogue with specifications, manual downloads and videos
- Support tickets with replies
- Onboarding checklist and compliance document checks
- Forced password change and profile completion on first login

**Admin portal**

- Distributor accounts and password resets
- Product and video management
- Manual upload, indexing, re-indexing and activation
- Ticket handling and analytics dashboard

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TanStack Start (SSR), Vite, Tailwind CSS, Radix UI |
| Backend | FastAPI, SQLAlchemy 2, Alembic, JWT authentication |
| Database | PostgreSQL with `pgvector` (Supabase) |
| AI | Google Gemini, `all-MiniLM-L6-v2` embeddings, PaddleOCR, PyMuPDF |
| Hosting | Netlify (frontend), Railway (backend) |

## How the chat works

1. A manual PDF is split into overlapping chunks, embedded and stored in `pgvector`.
2. A question is scoped to a product, then matched against the chunks and reranked, with a boost for error codes.
3. If the best match scores below `RETRIEVAL_MIN_SCORE`, the assistant abstains and suggests a ticket.
4. Otherwise Gemini answers using only the retrieved passages.

## Project structure

```
BioAssist/
├── backend/
│   ├── app/
│   │   ├── ai/         # retrieval, OCR, Gemini
│   │   ├── models/     # database models
│   │   ├── routers/    # API routes
│   │   ├── schemas/    # request and response models
│   │   ├── services/   # business logic
│   │   └── storage/    # local and Supabase storage
│   ├── alembic/        # migrations
│   ├── scripts/        # seed, admin creation, reindex
│   ├── sample_data/    # fictional demo PDFs
│   └── tests/
├── frontend/src/       # pages, components, API client, mocks
└── docs/               # API contract, deployment guide
```

## Getting started

### Option A: frontend only, with mock data

No backend, database or API key needed. You need a recent Node.js (22.12 or later is a safe choice).

```bash
git clone https://github.com/sranjit29794-bit/BioAssist.git
cd BioAssist/frontend
npm install
cp .env.example .env
npm run dev
```

Open the URL printed in the terminal (the backend expects `http://localhost:5173`).

### Option B: full stack

You also need Python 3.13 and a PostgreSQL database with `pgvector` (a Supabase project works). A Gemini API key is required for live answers.

**Backend**

```bash
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # then edit it
alembic upgrade head
python scripts/seed.py          # demo data
uvicorn app.main:app --reload
```

In `backend/.env`, set at least:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Your PostgreSQL connection string |
| `JWT_SECRET` | Output of `openssl rand -hex 32` |
| `GEMINI_API_KEY` | Your Gemini key |

The embedding and OCR models download on first run, so the first start takes longer. API docs are at `http://localhost:8000/docs`.

**Frontend**

In `frontend/.env`, set:

```
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:8000/api
```

Then run `npm run dev` in `frontend/`.

**Manuals:** the seeded manual records have no PDF files behind them. Upload the files in `backend/sample_data/manuals/` under **Admin → Knowledge Base** before testing chat.

## Demo accounts

For local development only (mock mode, or after seeding).

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@demo.com` | `demo1234` |
| Distributor | `distributor@demo.com` | `demo1234` |
| First-login distributor | `newdistributor@demo.com` | `temp1234` |

## Configuration

`backend/.env.example` documents every setting. The most useful ones:

| Variable | Default | Purpose |
| --- | --- | --- |
| `RETRIEVER_BACKEND` | `real` | `stub` uses a small built-in keyword corpus |
| `OCR_BACKEND` | `real` | `stub` returns test values instead of running OCR |
| `RETRIEVAL_MIN_SCORE` | `0.40` | Score below which chat abstains |
| `RAG_TOP_K` | `8` | Passages retrieved per question |
| `UPLOAD_DIR` | `uploads` | Where uploaded files are stored |
| `FRONTEND_ORIGINS` | `http://localhost:5173` | Allowed CORS origins |

## Document checks

| Document type | Required fields |
| --- | --- |
| GST Certificate | Company name, GSTIN, registration date, address |
| Trade License | Company name, licence number, issue date, expiry date |
| KYC Form | Company name, PAN, authorised signatory, address |
| Agreement | Company name, agreement date, signatory name, signature |

These checks confirm that fields are present and readable. They do not verify that a document is genuine.

## Tests

```bash
cd backend
pytest
```

The test setup uses in-memory SQLite and stub AI backends.

## Deployment

Netlify serves the frontend, Railway runs the backend and Supabase hosts the database. Production mode refuses to start with a weak `JWT_SECRET`, a localhost or wildcard CORS origin, or a missing database. Create the first admin with `scripts/create_admin.py`. Full steps are in [docs/DEPLOY.md](docs/DEPLOY.md).

## Further documentation

- [API contract](docs/API_CONTRACT.md)
- [Deployment guide](docs/DEPLOY.md)
- [Frontend and backend contract gaps](docs/CONTRACT_GAPS.md)

## Note

The seeded products and sample PDFs are fictional demo data.
