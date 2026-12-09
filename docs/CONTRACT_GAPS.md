# Contract Gaps & Mocked Integrations

This document records every integration or field mismatch between the standalone frontend UI and the backend API contract (`docs/API_CONTRACT.md`). All adaptations live inside `frontend/src/api/`.

## 1. Grounded AI Chat (`askQuestion` / `listMessages` in `src/api/chat.js`)

- **Contract shape**: `{ conversation_id, answer, sources: [{ document, page, snippet }], abstained, suggest_ticket }`.
- **UI component expectations**:
  - `src/pages/distributor/Chat.jsx` reads `result.answer` when applying an answer (`applyAnswer`), while persisted messages in `MessageThread` / `AssistantMessage` read `message.content`.
  - `src/components/distributor/chat/SourceChip.jsx` and `SourcesPanel.jsx` expect `source.id`, `source.doc_title`, `source.version`, `source.doc_type`, `source.page`, `source.snippet`.
- **Adapter behavior**: `src/api/chat.js` maps both `answer` and `content`, includes `conversation_id`, and maps each source via `mapSource()` so both `document` (contract) and `doc_title` / `version` / `doc_type` / `id` (UI) are always populated.
- **Mock behavior**: Matches keywords in `src/mocks/chat.js` (`mockAnswer`) with a 300–600 ms delay and persists conversations/messages to `localStorage`.

## 2. File Upload & OCR Extraction (`analyzeDocument` in `src/api/documents.js`)

- **Contract**: `POST /documents/analyse` (`multipart/form-data` with `file` and `doc_type`).
- **Mock behavior**: Simulates upload progress (`onProgress`), waits 300–600 ms, returns fixture extracted fields from `mockDocumentFields[doc_type]`, and persists the new document in `localStorage`. Real OCR/LLM extraction is deferred to the FastAPI backend.

## 3. Manual Upload & Indexing Pipeline (`uploadManual` in `src/api/admin.js`)

- **Contract**: `POST /admin/knowledge` (`multipart/form-data` with `file`, `product_id`, `title`, `version`).
- **Mock behavior**: Simulates upload progress, creates a manual record with `status: "uploaded"`, advances it via timers (`uploaded` -> `processing` -> `indexed`), and persists transitions to `localStorage`. Real PDF parsing/chunking/vector indexing is deferred to the FastAPI backend.

## 4. Ticket Attachments & Email Notifications (`src/api/tickets.js`, `src/components/layout/Topbar.jsx`)

- **Ticket attachments**: `createTicket` currently sends attachment filenames (`attachments: attachments.map(f => f.name)`) in JSON rather than uploading binary files. If binary attachment storage is required later, an upload endpoint or `multipart/form-data` ticket endpoint is needed.
- **Email / alerts**: No transactional email sender (`SendEmail`) is wired in the frontend; ticket updates and `Topbar.jsx` notifications are local mock state/fixtures.

## 5. Legacy Role Mapping (`src/api/auth.js`, `src/mocks/auth.js`)

- **Gap**: `base44/entities/User.jsonc` used `"admin"` / `"user"` whereas the portals require `"ADMIN"` / `"DISTRIBUTOR"`.
- **Adapter behavior**: `normalizeRole()` in `src/mocks/auth.js` and `src/api/auth.js` maps `"admin"` -> `"ADMIN"` and `"user"` / `"distributor"` -> `"DISTRIBUTOR"` (case-insensitive).

## 6. Backend Phase A Schema vs. Frontend UI Fields

- **Distributors (`users` vs `src/api/admin.js` / `Distributors.jsx`)**:
  - Frontend calls `PATCH /admin/distributors/{id}` with `{ status: "active" | "inactive" }` and `{ city }`, whereas the backend spec defines `PUT /admin/distributors/{id}` with `{ name, company, is_active }` and the `users` table has no `city` column.
  - Backend workaround (without altering `frontend/`): `routers/admin_users.py` accepts both `PUT` and `PATCH`, accepts both `is_active` and `status`, maps `is_active` -> `status` and `created_at` -> `joined_at`, and returns `city: "—"`.
- **Products, Tickets, and Knowledge Documents**:
  - Frontend mock shapes include `sku`, `summary`, `tests_per_hour`, `sample_capacity`, `launch_date` on products; `chunks`, `file_name`, `size_kb`, `pages`, `indexed_at` on knowledge manuals; and `distributor_name`, `product_name`, `updated_at`, `timeline`, `thread` on tickets. Phase B/C routers will either compute/join these fields or add adapter mappings.

## 7. Backend Phase B Contract Resolutions (Without Editing `frontend/`)

- **Ticket ID (`ticket_no` vs `id`)**:
  - Frontend `TicketRow.jsx`, `TicketsTable.jsx`, `LatestTickets.jsx`, and `TicketDetail.jsx` render `{ticket.id}` directly in a narrow `74px` monospace column (expecting `TKT-0001`) and navigate to `/tickets/${ticket.id}`.
  - Backend stores UUID `id` and sequential `ticket_no` (`TKT-0001`), returns `id: ticket.ticket_no` alongside `ticket_no` and `uuid: ticket.id`, and resolves `/tickets/{id}` and `/admin/tickets/{id}` by either UUID or `ticket_no`.
- **Route & Method Aliases**:
  - Frontend calls `/products` (`POST/PATCH/DELETE`), `/tickets` (admin list/detail/update via `PATCH` + `/replies`), and `/onboarding` + `POST /onboarding/steps/{id}/complete`, while the Phase B backend spec also expects `/admin/products*`, `/admin/tickets*` (`PUT`), `/onboarding/checklist`, and `PUT /onboarding/steps/{id}`. Both sets of paths/methods are exposed.
- **Products UI Fields**:
  - Added `sku`, `status`, `tests_per_hour`, `sample_capacity`, and `launch_date` to `products` in migration `0002` so Product list/detail/admin forms round-trip cleanly with real DB data. `summary` is derived from `description`.
- **Ticket Creation (`POST /api/tickets`)**:
  - Frontend `NewTicket.jsx` currently sends JSON `{ subject, description, priority, category, product_id, attachments: [filename] }`, while real file uploads use `multipart/form-data`. `POST /api/tickets` accepts both content types.
- **Onboarding Progress & Out-of-Order Steps**:
  - Exposed both `percent_complete` (UI) and `progress_percent`, allowed out-of-order completion matching `mockOnboardingSteps`, and surfaced the lowest-order incomplete step as `in_progress`.
- **Empty Analytics Buckets**:
  - `GET /api/admin/analytics` returns zero-filled daily buckets when `messages` has no rows for the selected `range`, or an empty list only if `range` has 0 days; actually, returning 0-count daily buckets allows the chart to render real zeros cleanly, while `top_products` / `top_unanswered` are empty lists until Phase C chat data exists.

## 8. Key-Set Diff Audit (Real Backend JSON vs. Frontend Mocks)

| Endpoint | Mock Keys Missing / Type Mismatch Fixed | Backend Additive Keys (Safe Superset) |
| :--- | :--- | :--- |
| `GET /api/distributor/overview` | **`next_step` fixed**: mock returns full step object `{ id, label, ... } \| null`; backend previously returned `str \| null`, crashing `OnboardingMini.jsx:54` (`nextStep.label.toLowerCase()`). `steps[*]` also includes both `label` and `title`. | `steps[*].title`; nested `recent_tickets[*]` includes `ticket_no, uuid, distributor_company, resolved_at, updates, attachments` |
| `GET /api/onboarding` & `/onboarding/checklist` | **`next_step` fixed**: mock returns step object `{ id, label, description, status, order, required_docs } \| null`; backend previously returned `str \| null` (`Onboarding.jsx:27,90` reads `next_step.id` and `next_step.label.toLowerCase()`). | `progress_percent` (mirrors `percent_complete`), `steps[*].title` (mirrors `label`) |
| `GET /api/products` & `/products/{id}` | All 12 mock keys (`id, sku, name, category, status, summary, description, specs, manuals, tests_per_hour, sample_capacity, launch_date`) present and type-compatible. | `is_fictional` |
| `GET /api/tickets`, `/tickets/{id}`, `/admin/tickets` | All mock keys present (`id` is `TKT-XXXX`, `product_name`, `distributor_name`, `attachments` defaults `[]`). Note: mock stored company name in `distributor_name`, whereas backend sets `distributor_name = user.name` and exposes `distributor_company = user.company` (both non-null strings). | `ticket_no, uuid, distributor_company, resolved_at, updates` |
| `GET /api/admin/distributors` | All 9 mock keys present (`city` returns `"—"` because `users` table has no city column). | `is_active, must_change_password` |
| `GET /api/admin/overview` | All 7 top-level keys and nested keys match mock (`latest_tickets` returns up to 5 rows vs 4 in mock; `tickets_by_category` reflects actual ticket categories in DB). | None |
| `GET /api/admin/analytics` | All 7 top-level keys (`range, questions_over_time, totals, abstain_rate, top_products, resolution, top_unanswered`) match mock. | None |

## 9. Backend Phase C Chat Contract Resolutions (Without Editing `frontend/`)

- **Conversation Detail vs Messages Path**:
  - Frontend `src/api/chat.js` fetches `GET /chat/conversations/{id}/messages` returning `{ items }`, whereas the Phase C backend spec expects `GET /api/chat/conversations/{id}` with messages in order. Backend exposes both endpoints returning ordered messages.
- **Conversation Creation Flow (`POST /api/chat/conversations`)**:
  - Frontend `Chat.jsx` calls `POST /chat/conversations` with `{ title }` before calling `POST /chat/query`. Backend supports both pre-created `conversation_id` and implicit conversation creation when `conversation_id` is omitted on `POST /api/chat/query`.
- **Source & Abstained Message Fields**:
  - Backend stores canonical `{ id, document, doc_title, version, doc_type, page, snippet }` metadata from retrieval chunks, returns both `answer` and `content` on `POST /chat/query`, includes `used_fallback` (for Gemini fallback transparency), and attaches `question` to abstained assistant messages in conversation history so `AbstainedCard.jsx` can prefill `/app/tickets/new` even after reload.


## 10. Backend Phase D Knowledge Base & Documents Resolutions (Without Editing `frontend/`)

- **Documents Upload Path (`POST /documents/analyse` vs `/documents/upload`)**:
  - Frontend `src/api/documents.js` posts to `POST /documents/analyse`, whereas the backend Phase D spec defines `POST /documents/upload`. Both endpoints are exposed pointing to the same handler.
- **Validation Fields Array (`fields` vs `extracted` / `missing_fields`)**:
  - `validation_documents` stores `extracted` (dict) and `missing_fields` (list), while `ResultCard.jsx` and `HistoryTable.jsx` expect `fields: [{ label, value, found }]` and `name` (`file_name`). Backend computes and returns `fields` alongside `extracted` and `missing_fields`.
- **Manuals Chunk Count & UI Polling Metadata (`chunks` vs `chunk_count`)**:
  - `knowledge_documents` stores `chunk_count`, while `ManualsTable.jsx` renders `manual.chunks`, `manual.file_name`, `manual.product_sku`, `manual.version`, `manual.uploaded_at`, and `PipelineStatus.jsx` displays `manual.error` when `status == "failed"`. Backend returns all of those fields joined with `products`.
- **File Size Limits (`10 MB` backend vs `25 MB` client check on manuals)**:
  - `ManualUploadCard.jsx` checks `size > 25 MB` client-side, while Phase D security enforces a strict `10 MB` streaming ceiling (`413`) and PDF magic-byte verification (`%PDF`, `415`) server-side.

## 11. OCR Fix & Onboarding Document Linking Resolutions

- **Client vs Backend OCR Upload Timeout**:
  - `src/api/client.js` defaults Axios `timeout` to `30000 ms`, which caused real CPU PaddleOCR requests on PNG/JPG/scanned PDFs (`~30-45 s`) to fail client-side even when backend succeeded. `analyzeDocument()` in `src/api/documents.js` now overrides `timeout: 125000`, matching backend `OCR_TIMEOUT_SECONDS = 120.0`.
- **Upload Endpoint Path (`POST /documents/upload` vs `/documents/analyse`)**:
  - Updated `src/api/documents.js` to call `POST /documents/upload` (while `/documents/analyse` remains aliased on backend), returning additive fields `{ status: "complete" | "incomplete" | "rejected", reason, message, detected_type, onboarding: { progress_percent, completed_steps, next_step } }`.
- **Onboarding Checklist `required_docs` Shape**:
  - Backend `OnboardingDocItem` preserves existing UI keys (`label`, `done`) and adds `{ doc_type, state: "missing" | "verified" | "rejected", last_upload_id }`, plus `auto_completes` on steps. Document-backed steps and `Approval` enforce server-side automation (`409` on manual `PUT /onboarding/steps/{id}` or `POST /onboarding/steps/{id}/complete`), while `Training` remains manual.
- **Distributor Portal Product Details, Video & Chat Extensions**:
  - `ProductOut` includes additive `model_number`, `manufacturer`, `video`, and `manuals[*].document_type` / `url`; `ChatQueryRequest` accepts optional `product_id` while remaining backwards compatible with callers omitting it.
