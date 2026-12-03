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

