# BioAssist AI — Backend API Contract

All endpoints are served under `VITE_API_BASE_URL` (default: `http://localhost:8000/api`) using `snake_case` JSON fields, string IDs, and ISO-8601 UTC timestamps.

## Transport & Auth

- Client: `frontend/src/api/client.js` (`axios`, `USE_MOCK` controlled by `VITE_USE_MOCK`, default `true`).
- Auth header: `Authorization: Bearer <token>` (attached automatically from `localStorage["bioassist.session"]`).
- Error responses:
  - `401` (non-login endpoints): clears session and redirects to `/login`.
  - `403` with `{ "detail": "password_change_required" }`: updates local `must_change_password` flag and redirects to `/change-password`.
  - `403` (all other cases): redirects to `/forbidden`.
  - `422`: `{ "detail": [{ "loc": ["body", "<field>"], "msg": "<message>" }] }`.
  - Other errors: `{ "detail": "<message>" }`.

## Endpoints

| Area | Function | Method & Path | Response Shape |
| --- | --- | --- | --- |
| Health | — | `GET /api/health` | `{ status, database: "connected" \| "unreachable", version }` |
| Auth | `login` | `POST /auth/login` | `{ token, user: { id, name, email, role, company, city, must_change_password } }` (`role`: `DISTRIBUTOR` \| `ADMIN`) |
| Auth | `me` | `GET /auth/me` | `user` |
| Auth | `changePassword` | `POST /auth/change-password` | `{ token, user }` (body: `{ current_password, new_password }`; returns fresh token with `must_change_password: false`) |
| Auth | `completeProfile` | `POST /auth/complete-profile` | `{ token, user }` (DISTRIBUTOR only while `must_change_password: true`; body: `{ name, company, city, new_password }`; returns fresh token with `must_change_password: false`) |
| Auth | `logout` | `POST /auth/logout` | `{ detail }` |
| Distributor Dashboard | `getDistributorOverview` | `GET /distributor/overview` | `{ open_tickets, onboarding_percent, documents_pending, questions_asked, sparks, recent_tickets, steps, next_step }` |
| Chat | `listConversations` | `GET /chat/conversations` | `{ items }` |
| Chat | `listMessages` | `GET /chat/conversations/{id}/messages` (also `GET /chat/conversations/{id}`) | `{ items }` (`/{id}` also returns metadata + `messages`) |
| Chat | `createConversation` | `POST /chat/conversations` | `conversation` |
| Chat | `askQuestion` | `POST /chat/query` | `{ id, conversation_id, answer, content, sources: [{ document, doc_title, page, snippet }], abstained, suggest_ticket, used_fallback, created_at }` |
| Products | `listProducts` | `GET /products?q=&category=&status=` | `{ items, total }` |
| Products | `listCategories` | `GET /products/categories` | `{ items }` |
| Products | `getProduct` | `GET /products/{id}` | `product` |
| Products | `createProduct` | `POST /products` (also `/admin/products`) | `product` |
| Products | `updateProduct` | `PATCH /products/{id}` (also `PUT`, `/admin/products/{id}`) | `product` |
| Products | `deleteProduct` | `DELETE /products/{id}` (also `/admin/products/{id}`) | `{ deleted, id }` |
| Onboarding | `getOnboarding` | `GET /onboarding` (also `/onboarding/checklist`) | `{ steps, percent_complete, progress_percent, next_step }` |
| Onboarding | `completeStep` | `POST /onboarding/steps/{step_id}/complete` (also `PUT /onboarding/steps/{id}`) | `{ steps, percent_complete, progress_percent, next_step }` |
| Documents | `listDocuments` | `GET /documents` | `{ items, total }` |
| Documents | — | `GET /documents/{id}` | `document` (own only; `404` otherwise) |
| Documents | `analyzeDocument` | `POST /documents/analyse` (`multipart/form-data`, also `POST /documents/upload`) | `document` (`{ id, name, doc_type, status, size_kb, uploaded_at, fields, extracted, missing_fields, url }`) |
| Tickets | `listTickets` | `GET /tickets?status=&priority=&category=` (also `GET /admin/tickets`) | `{ items, total }` |
| Tickets | `getTicket` | `GET /tickets/{id}` (also `GET /admin/tickets/{id}`) | `ticket` |
| Tickets | `createTicket` | `POST /tickets` (JSON or `multipart/form-data`) | `ticket` |
| Tickets | `addComment` | `POST /tickets/{id}/comments` | `comment` |
| Tickets | `updateTicket` | `PATCH /tickets/{id}` (also `PUT`, `/admin/tickets/{id}`) | `ticket` |
| Tickets | `addSupportReply` | `POST /tickets/{id}/replies` | `ticket` |
| Files | — | `GET /files/{kind}/{id}/{name}` | Protected binary file download (owner or `ADMIN`) |
| Admin | `getAdminOverview` | `GET /admin/overview` | `{ stats, trends, sparks, questions_per_day, tickets_by_category, latest_tickets, system_health }` |
| Admin | `listDistributors` | `GET /admin/distributors?status=` | `{ items }` |
| Admin | `createDistributor` | `POST /admin/distributors` | `{ distributor, temporary_password }` (body: `{ email }`, `201`; duplicate email `409`; sets `must_change_password: true`) |
| Admin | `updateDistributor` | `PUT /admin/distributors/{id}` (also `PATCH`) | `distributor` (body: `{ name?, company?, is_active?, status? }`) |
| Admin | `resetDistributorPassword` | `POST /admin/distributors/{id}/reset-password` | `{ temporary_password }` |
| Admin | `listManuals` | `GET /admin/knowledge` (also `GET /admin/knowledge/{id}`) | `{ items, total }` |
| Admin | `uploadManual` | `POST /admin/knowledge` (`multipart/form-data`: `file`, `product_id`, `title`, `version`) | `manual` (`uploaded` initially; background transitions `processing -> indexed \| failed`) |
| Admin | `deleteManual` | `DELETE /admin/knowledge/{id}` | `{ deleted, id, detail, warning? }` |
| Admin | `getAnalytics` | `GET /admin/analytics?range=7\|14\|30` | `{ range, questions_over_time, totals, abstain_rate, top_products, resolution, top_unanswered }` |
| Admin | `listTeam` | `GET /admin/team` | `{ items }` |
