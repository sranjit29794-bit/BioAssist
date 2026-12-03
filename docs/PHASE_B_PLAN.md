# Backend Phase B Plan — Products, Tickets, Onboarding & Dashboards

Source of truth: `frontend/src/api/*.js`, `frontend/src/mocks/data.js`, frontend components, `docs/API_CONTRACT.md`, and `docs/CONTRACT_GAPS.md`. Where the contract and mocks/frontend diverge, endpoints support both shapes/paths without editing `frontend/`.

## 1. Products (`routers/products.py`, `services/product_service.py`)

| Method | Path (Frontend & Contract Aliases) | Auth | Request / Query | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Any logged-in user | `?q=&category=&status=` (defaults to active unless admin filters or `status=all`) | `{ "items": [ProductSummary], "total": int }` |
| `GET` | `/api/products/categories` | Any logged-in user | — | `{ "items": [str] }` |
| `GET` | `/api/products/{id}` | Any logged-in user | Path `id` (UUID or `sku`) | `ProductDetail` (`id, sku, name, category, status, summary, description, specs, tests_per_hour, sample_capacity, launch_date, manuals, is_fictional`) |
| `POST` | `/api/admin/products` & `/api/products` | `ADMIN` | `{ name, sku?, category, status?, description, specs?, tests_per_hour?, sample_capacity?, launch_date?, is_fictional? }` | `201`: `ProductDetail` |
| `PUT` / `PATCH` | `/api/admin/products/{id}` & `/api/products/{id}` | `ADMIN` | Partial or full product fields | `200`: `ProductDetail` |
| `DELETE` | `/api/admin/products/{id}` & `/api/products/{id}` | `ADMIN` | Path `id` | `200`: `{ "deleted": true, "id": str }` or `409` if referenced by `tickets` or `knowledge_documents` |

## 2. Tickets & File Storage (`routers/tickets.py`, `routers/admin_tickets.py`, `routers/files.py`, `services/ticket_service.py`, `storage/`)

| Method | Path (Frontend & Contract Aliases) | Auth | Request / Query | Response |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/tickets` | `DISTRIBUTOR` / `ADMIN` | JSON `{ subject, description, priority, category, product_id?, attachments? }` OR `multipart/form-data` with fields + `files` (`.pdf,.jpg,.jpeg,.png`, <= 10 MB) | `201`: `TicketDetail` |
| `GET` | `/api/tickets` | Any logged-in user | `?status=&priority=&category=&q=` (`DISTRIBUTOR` sees own only; `ADMIN` sees all) | `{ "items": [TicketSummary], "total": int }` |
| `GET` | `/api/tickets/{id}` | Any logged-in user | Path `id` (UUID or `ticket_no`); `DISTRIBUTOR` gets `404` on other users' tickets | `TicketDetail` (`id: ticket_no, ticket_no, uuid, distributor_id, distributor_name, distributor_company, subject, description, product_id, product_name, category, priority, status, created_at, updated_at, resolved_at, assigned_to, attachments, timeline, thread, updates`) |
| `POST` | `/api/tickets/{id}/comments` | Owner `DISTRIBUTOR` or `ADMIN` | `{ body? / message? }` | `201`: `{ "id", "author", "role", "body", "at" }` |
| `GET` | `/api/admin/tickets` | `ADMIN` | `?status=&priority=&category=&q=` | `{ "items": [TicketSummary], "total": int }` |
| `GET` | `/api/admin/tickets/{id}` | `ADMIN` | Path `id` (UUID or `ticket_no`) | `TicketDetail` |
| `PUT` / `PATCH` | `/api/admin/tickets/{id}` & `/api/tickets/{id}` | `ADMIN` | `{ status?, assigned_to?, priority?, reply? }` (`open->in_progress->resolved`, `resolved->in_progress`; invalid -> `422`; sets `resolved_at`) | `200`: `TicketDetail` |
| `POST` | `/api/tickets/{id}/replies` | `ADMIN` | `{ body? / message?, status? }` | `201`: `TicketDetail` |
| `GET` | `/api/admin/team` | `ADMIN` | — | `{ "items": [str] }` (support assignees from DB users / defaults) |
| `GET` | `/api/files/{kind}/{id}/{name}` | Authenticated owner or `ADMIN` | Path params (`kind="tickets"`, `id=<ticket_uuid>`, `name=<stored_name>`) | `FileResponse` (with safe Content-Disposition) or `403`/`404` |

## 3. Onboarding (`routers/onboarding.py`, `services/onboarding_service.py`)

| Method | Path (Frontend & Contract Aliases) | Auth | Request | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/onboarding` & `/api/onboarding/checklist` | Any logged-in user | — | `{ "steps": [OnboardingStep], "percent_complete": int, "progress_percent": int, "next_step": OnboardingStep \| null }` |
| `POST` | `/api/onboarding/steps/{id}/complete` | `DISTRIBUTOR` / `ADMIN` | Optional `{ completed?: bool }` (defaults `true`) | `200`: Updated onboarding payload (`steps, percent_complete, progress_percent, next_step`) |
| `PUT` | `/api/onboarding/steps/{id}` | `DISTRIBUTOR` / `ADMIN` | `{ status?: "not_started"\|"in_progress"\|"done", completed?: bool }` | `200`: Updated onboarding payload |

## 4. Dashboards & Analytics (`routers/dashboard.py`, `routers/admin_analytics.py`, `services/analytics_service.py`)

| Method | Path | Auth | Query | Response |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/distributor/overview` | `DISTRIBUTOR` / `ADMIN` | — | `{ open_tickets, onboarding_percent, documents_pending, questions_asked, sparks, recent_tickets, steps, next_step }` |
| `GET` | `/api/admin/overview` | `ADMIN` | — | `{ stats, trends, sparks, questions_per_day, tickets_by_category, latest_tickets, system_health }` |
| `GET` | `/api/admin/analytics` | `ADMIN` | `?range=7\|14\|30` (default `14`) | `{ range, questions_over_time, totals, abstain_rate, top_products, resolution, top_unanswered }` |

## 5. Schema Migration (`0002_phase_b_tickets_products.py`)

- `products`: add `sku` (`String(40)`), `status` (`String(20)`, default `'active'`), `tests_per_hour` (`Integer`, default `0`), `sample_capacity` (`Integer`, default `0`), `launch_date` (`DateTime(timezone=True)`).
- `tickets`: add `resolved_at` (`DateTime(timezone=True)`), `updated_at` (`DateTime(timezone=True)`), `attachments` (`JSON`, default `[]`); create PostgreSQL `ticket_no_seq` sequence (with locked fallback on SQLite).
- Keep RLS enabled with no anon policies on all tables.
