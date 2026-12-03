# Base44 Removal Plan (`frontend/`)

> **Phase 1 (Read-Only Audit)** — No source files under `frontend/` were modified during this audit.

---

## 1. Project Map (`frontend/`)

### Folder Tree (excluding `node_modules/`, `.tanstack/`, `.wrangler/`)

```text
frontend/
├── base44/
│   ├── config.jsonc                      # Base44 app config ("name": "base44-app")
│   └── entities/
│       └── User.jsonc                    # Base44 User entity schema (role: "admin" | "user")
├── components.json                       # shadcn/ui config (aliases, Tailwind CSS path)
├── eslint.config.js                      # ESLint flat config (ignores .wrangler, .tanstack, ui/**)
├── jsconfig.json                         # Path alias @/* -> ./src/*
├── package.json                          # "base44-tanstack-app", scripts & deps
├── postcss.config.js                     # PostCSS + Tailwind
├── tailwind.config.js                    # Design tokens (ink, brand, aqua, mint, canvas, etc.)
├── vite.config.js                        # Vite + @base44/vite-plugin + @cloudflare/vite-plugin + TanStack Start + React
├── wrangler.jsonc                        # Cloudflare Worker entry ("main": "src/server.js")
└── src/
    ├── index.css                         # CSS variables, typography, glass/hex-grid utilities
    ├── router.jsx                        # TanStack Router + SSR Query integration
    ├── routeTree.gen.ts                  # Auto-generated TanStack Router manifest
    ├── server.js                         # Base44 managed Cloudflare Worker fetch handler + route error capture
    ├── start.js                          # TanStack Start instance with Base44 + error-capture middleware
    ├── api/                              # Domain API modules (already support USE_MOCK + axios http)
    │   ├── admin.js                      # getAdminOverview, listDistributors, createDistributor, updateDistributor, listManuals, uploadManual, deleteManual, getAnalytics, listTeam
    │   ├── auth.js                       # login, me, logout, unwrapError
    │   ├── base44Client.js               # @base44/sdk createClient(...)
    │   ├── chat.js                       # listConversations, listMessages, createConversation, askQuestion
    │   ├── client.js                     # axios instance (VITE_API_BASE_URL, VITE_USE_MOCK, JWT Bearer, 401/403 redirects, unwrapError, fieldErrors)
    │   ├── dashboard.js                  # getDistributorOverview
    │   ├── documents.js                  # listDocuments, analyzeDocument
    │   ├── onboarding.js                 # getOnboarding, completeStep
    │   ├── products.js                   # listProducts, listCategories, getProduct, createProduct, updateProduct, deleteProduct
    │   └── tickets.js                    # listTickets, getTicket, createTicket, addComment, updateTicket, addSupportReply
    ├── context/
    │   └── AuthContext.jsx               # BioAssist session context (localStorage "bioassist.session", login/logout/role)
    ├── hooks/
    │   ├── use-mobile.jsx
    │   ├── use-size.jsx
    │   └── useCountUp.js
    ├── layouts/
    │   ├── AdminLayout.jsx               # <RequireRole role="ADMIN"><PortalShell .../></RequireRole>
    │   └── DistributorLayout.jsx         # <RequireRole role="DISTRIBUTOR"><PortalShell .../></RequireRole>
    ├── lib/
    │   ├── ai.server.js                  # Base44 AI Gateway adapter (@tanstack/ai-openai)
    │   ├── app-params.js                 # @base44/sdk getAccessToken + VITE_BASE44_* params
    │   ├── auth-middleware.js            # Base44 server request/function middleware
    │   ├── AuthContext.jsx               # Base44 platform AuthContext + authQuery (base44.auth.*)
    │   ├── authMfa.js                    # Base44 MFA login/social/PKCE helpers
    │   ├── authMfaFlow.js                # Base44 MFA challenge/enrollment helpers
    │   ├── authReturnTo.js               # ?returnTo= / ?from_url= sanitizer
    │   ├── documentTypes.js
    │   ├── error-capture.js              # Base44 managed error-capture middleware
    │   ├── error-capture.server.js       # Base44 error-capture Cloudflare Worker reporter
    │   ├── format.js
    │   ├── navigation.js                 # PORTALS, DISTRIBUTOR_NAV, ADMIN_NAV
    │   ├── query-client.js               # TanStack QueryClient factory
    │   ├── session.js                    # localStorage "bioassist.session" helpers + homeForRole()
    │   ├── ticketOptions.js
    │   └── utils.js
    ├── mocks/
    │   ├── auth.js                       # DEMO_USERS, login, me, logout
    │   ├── chat.js                       # mockAnswer, mockConversations, mockMessages
    │   ├── data.js                       # mockProducts, mockTickets, mockDocuments, mockOnboardingSteps, mockDistributors, mockManuals, mockTeam, analytics fixtures
    │   └── index.js                      # delay, randomDelay, mockError
    ├── pages/
    │   ├── Forbidden.jsx                 # 403 page ("This portal isn't yours")
    │   ├── Login.jsx                     # BioAssist custom login screen (BrandPanel + LoginForm)
    │   ├── NotFound.jsx                  # 404 page
    │   ├── PlaceholderPage.jsx
    │   ├── UiKit.jsx                     # /ui-kit component showcase
    │   ├── admin/                        # Analytics, Dashboard, Distributors, Knowledge, Products, TicketDetail, Tickets
    │   └── distributor/                  # Chat, Dashboard, Documents, NewTicket, Onboarding, ProductDetail, Products, TicketDetail, Tickets
    ├── routes/                           # TanStack Start file-based routes
    │   ├── __root.jsx                    # RootDocument (<html>, <Base44Scripts />) & RootComponent (nested AuthProviders)
    │   ├── _authed.jsx                   # Base44 AuthGate wrapper around all _authed/* routes
    │   ├── login.jsx                     # Base44 platform /login (LoginPage)
    │   ├── register.jsx                  # Base44 /register (RegisterPage)
    │   ├── forgot-password.jsx           # Base44 /forgot-password (ForgotPasswordPage)
    │   ├── reset-password.jsx            # Base44 /reset-password (ResetPasswordPage)
    │   ├── mfa.jsx                       # Base44 /mfa (MfaPage)
    │   └── _authed/
    │       ├── index.jsx                 # "/" -> redirects to /app, /admin, or /portal-login
    │       ├── portal-login.jsx          # "/portal-login" -> pages/Login.jsx
    │       ├── forbidden.jsx             # "/forbidden" -> pages/Forbidden.jsx
    │       ├── ui-kit.jsx                # "/ui-kit" -> pages/UiKit.jsx
    │       ├── app.jsx                   # "/app" -> DistributorLayout
    │       ├── app.index.jsx             # "/app/" -> distributor/Dashboard
    │       ├── app.chat.jsx              # "/app/chat" -> distributor/Chat
    │       ├── app.products.index.jsx    # "/app/products" -> distributor/Products
    │       ├── app.products.$productId.jsx
    │       ├── app.onboarding.jsx        # "/app/onboarding" -> distributor/Onboarding
    │       ├── app.documents.jsx         # "/app/documents" -> distributor/Documents
    │       ├── app.tickets.index.jsx     # "/app/tickets" -> distributor/Tickets
    │       ├── app.tickets.new.jsx       # "/app/tickets/new" -> distributor/NewTicket
    │       ├── app.tickets.$ticketId.jsx
    │       ├── admin.jsx                 # "/admin" -> AdminLayout
    │       ├── admin.index.jsx           # "/admin/" -> admin/Dashboard
    │       ├── admin.distributors.jsx    # "/admin/distributors" -> admin/Distributors
    │       ├── admin.products.jsx        # "/admin/products" -> admin/Products
    │       ├── admin.knowledge.jsx       # "/admin/knowledge" -> admin/Knowledge
    │       ├── admin.tickets.index.jsx   # "/admin/tickets" -> admin/Tickets
    │       ├── admin.tickets.$ticketId.jsx
    │       └── admin.analytics.jsx       # "/admin/analytics" -> admin/Analytics
    └── components/
        ├── DefaultCatchBoundary.jsx
        ├── NotFound.jsx
        ├── admin/                        # analytics/, dashboard/, distributors/, knowledge/, products/, shared/, tickets/
        ├── auth/                         # Base44 platform auth UI (AuthGate, AuthLayout, ConsentPage, ForgotPasswordPage, GoogleIcon, LoginPage, Mfa*, RegisterPage, ResetPasswordPage, UserNotRegistered, parts)
        ├── brand/                        # LogoMark.jsx
        ├── distributor/                  # chat/, dashboard/, documents/, onboarding/, products/, shared/, tickets/
        ├── kit/                          # Custom design-system primitives
        ├── layout/                       # Footer, MobileNav, PageHeader, PageTransition, PortalShell, RequireRole, Sidebar, SidebarContent, Topbar
        ├── login/                        # BrandPanel, LoginForm, MiniChat
        ├── ui/                           # shadcn/ui primitives (plus 4 Base44-added image helper files)
        └── uikit/                        # ControlsSection, DataSection, FeedbackSection
```

### `package.json` Scripts & Key Dependencies

- **Scripts**: `dev` (`vite dev`), `build` (`vite build`), `lint` (`eslint . --quiet`), `lint:fix` (`eslint . --fix`), `preview` (`vite preview`).
- **Base44 / Cloudflare packages**:
  - `@base44/sdk` (`^0.8.64`)
  - `@base44/vite-plugin` (`^1.0.56`)
  - `@cloudflare/vite-plugin` (`^1.54.6`)
  - `wrangler` (`^4.130.0`)
  - `@tanstack/ai`, `@tanstack/ai-openai`, `@tanstack/ai-react` (only imported by `src/lib/ai.server.js` for Base44 AI Gateway; also causes `npm install` `ERESOLVE` conflict)
- **Core app packages**: `react` (`^19.1.0`), `react-dom` (`^19.1.0`), `@tanstack/react-router` (`^1.170.0`), `@tanstack/react-start` (`^1.168.60`), `@tanstack/react-query` (`^5.84.1`), `axios` (`^1.21.1`), `framer-motion`, `lucide-react`, `recharts`, `sonner`, `zod`, Radix UI primitives, `tailwindcss`.

### `frontend/base44/` Entity Schemas

- `frontend/base44/config.jsonc`: `{ "name": "base44-app", "site": { "installCommand": "npm install", "buildCommand": "npm run build", "serveCommand": "npm run dev", "outputDirectory": "./dist" } }`.
- `frontend/base44/entities/User.jsonc`: only one Base44 entity schema exists (`User`, with `role` enum `["admin", "user"]`). All domain entities (products, tickets, documents, onboarding steps, distributors, manuals, chat conversations/messages) are already modeled in `src/mocks/data.js` and `src/mocks/chat.js`, not as Base44 entities.

---

## 2. `npm install` & `npm run dev` Check

1. **`npm install` (plain)**: **FAILED** with `ERESOLVE unable to resolve dependency tree` — `@tanstack/ai@0.54.0` vs `@tanstack/ai-openai@0.22.8` (which requires peer `@tanstack/ai@"^0.55.0"`). There is no `package-lock.json` in `frontend/`.
2. **`npm install --legacy-peer-deps --no-package-lock`**: Installed cleanly (exit code `0`, 650 packages audited).
3. **`npm run dev` inside sandbox**: **FAILED** because `@cloudflare/vite-plugin` (`wrangler`) throws `EPERM: operation not permitted, mkdir 'C:\Users\Ranjit singh\AppData\Roaming\xdg.config\.wrangler\logs'`.
4. **`npm run dev` outside sandbox**: **Starts** (`VITE v8.4.1 ready in 7024 ms`, serves `http://localhost:5173/` with HTTP `200`), and `@base44/vite-plugin` logs:
   `[base44] No Base44 backend configured — VITE_BASE44_APP_BASE_URL is not set, so /api requests have nowhere to go.`

---

## 3. How Auth, Portals, Roles, and Data Work Today

### Current Two-Layer Auth Flow
1. **Outer Base44 Gate (blocks standalone access)**:
   - `src/routes/__root.jsx` wraps the app in `AuthProvider` from `src/lib/AuthContext.jsx` AND renders `<Base44Scripts />` from `"base44:document"`.
   - `src/routes/_authed.jsx` runs `beforeLoad: requireSignedIn` (`src/components/auth/AuthGate.jsx`), which reads `authQuery` (`src/lib/AuthContext.jsx`) -> checks `base44.auth.hasToken()` and `base44.auth.me()`.
   - Because there is no Base44 token/backend, visiting `/` or `/portal-login` or `/app` or `/admin` immediately redirects to `/login` (`src/routes/login.jsx` -> `src/components/auth/LoginPage.jsx`, Base44's Google/MFA/email login).
2. **Inner BioAssist Portal Auth (`src/context/AuthContext.jsx`)**:
   - Already implemented inside `src/context/AuthContext.jsx`, `src/lib/session.js`, `src/api/auth.js`, and `src/mocks/auth.js`.
   - Stores `{ token, user }` in `localStorage` under `"bioassist.session"`.
   - On mount, restores session and calls `authApi.me()` (`mockAuth.me()` when `USE_MOCK=true`, `GET /auth/me` otherwise).
   - BioAssist's styled login screen lives at `/portal-login` (`src/routes/_authed/portal-login.jsx` -> `src/pages/Login.jsx` -> `src/components/login/LoginForm.jsx`).
   - Current mock credentials in `src/mocks/auth.js` & `src/components/login/LoginForm.jsx` are `distributor@biorad.demo` and `admin@biorad.demo` (password `demo1234`), NOT `distributor@demo.com` / `admin@demo.com` yet.

### Portal & Role Separation
- **Roles**: `DISTRIBUTOR` and `ADMIN` (`src/lib/session.js` `homeForRole`: `ADMIN` -> `/admin`, else `/app`).
- **Layouts & Guards**:
  - `src/layouts/DistributorLayout.jsx` wraps `/app/*` in `<RequireRole role="DISTRIBUTOR">`.
  - `src/layouts/AdminLayout.jsx` wraps `/admin/*` in `<RequireRole role="ADMIN">`.
  - `src/components/layout/RequireRole.jsx` reads `useAuth()` from `@/context/AuthContext`: if `!user` -> navigates to `/portal-login` (must become `/login`); if `user.role !== role` -> navigates to `/forbidden` (`src/pages/Forbidden.jsx`, the 403 page).

### Pages & Data Dependencies
- **Zero pages depend on `base44.entities.*` or `base44.integrations.*`**. Every screen in both portals (`src/pages/distributor/*` and `src/pages/admin/*`) already calls `src/api/{admin,auth,chat,dashboard,documents,onboarding,products,tickets}.js`, which switch between `src/mocks/{auth,chat,data}.js` (`USE_MOCK`) and `src/api/client.js` (`http`).
- **Gaps vs. Phase 2 requirements**:
  1. `src/mocks/data.js` and `src/mocks/chat.js` currently mutate in-memory arrays/objects and do **not** persist across page reloads in `localStorage`.
  2. `src/api/chat.js` `askQuestion` returns `assistant` (`{ content, abstained, suggest_ticket, sources }`) without `answer` on the returned object, whereas `src/pages/distributor/Chat.jsx` reads `result.answer` (existing bug) and sources use `doc_title` instead of `document`.
  3. Demo credentials in `src/mocks/auth.js` and `src/components/login/LoginForm.jsx` use `@biorad.demo` instead of `@demo.com`, and `src/mocks/auth.js` / `src/context/AuthContext.jsx` do not yet normalize old role strings (`"admin"` -> `"ADMIN"`, `"user"` / `"distributor"` -> `"DISTRIBUTOR"`).
  4. Unauthenticated/logout/401 redirects currently point to `/portal-login` instead of `/login`.
  5. Base44 platform files, Vite plugin, Cloudflare/wrangler config, and `@base44/*` dependencies are still present.

---

## 4. Every Base44 / Cloudflare Reference Found

> Note: No `index.html` or `.env*` files exist in `frontend/`. `src/routes/__root.jsx` renders the HTML document.

| File | Line(s) | What it does | Replacement / Action |
| --- | --- | --- | --- |
| `frontend/package.json` | 2, 14, 15, 47–49, 87, 97 | Package name `"base44-tanstack-app"`; deps `@base44/sdk`, `@base44/vite-plugin`, `@tanstack/ai*` (broken peer dep), `@cloudflare/vite-plugin`, `wrangler` | Rename to `"bioassist-frontend"`; remove `@base44/sdk`, `@base44/vite-plugin`, `@cloudflare/vite-plugin`, `wrangler` (and unused `@tanstack/ai*` if `ai.server.js` is removed) |
| `frontend/vite.config.js` | 2, 3, 11, 31–33, 37–44 | Imports `@base44/vite-plugin` and `@cloudflare/vite-plugin`; excludes `@base44/vite-plugin` from prebundle; `base44(...)` & `cloudflare(...)` plugins; Base44 sourcemap comment | Remove `base44` and `cloudflare` plugins, `SDK_TRANSPORTS`, and `ssr` Base44 comment; keep `tanstackStart({ srcDirectory: "src" })` and `react()` |
| `frontend/wrangler.jsonc` | 1–7 | Cloudflare Worker config (`"name": "base44-tanstack-app"`, `"main": "src/server.js"`) | Delete file |
| `frontend/base44/config.jsonc` | 1–9 | Base44 app config | Delete `frontend/base44/` folder last |
| `frontend/base44/entities/User.jsonc` | 1–17 | Base44 `User` entity schema (`role: "admin" \| "user"`) | Reference for role mapping; delete `frontend/base44/` folder last |
| `frontend/eslint.config.js` | 7 | Ignores `".wrangler"` | Remove `".wrangler"` from `ignores` |
| `frontend/jsconfig.json` | 10 | Excludes `".wrangler"` | Remove `".wrangler"` from `exclude` |
| `frontend/src/routes/__root.jsx` | 5, 7, 38, 52, 66 | Imports `AuthProvider` from `@/lib/AuthContext` and `Base44Scripts` from `"base44:document"`; wraps app; renders `<Base44Scripts />` | Remove `Base44Scripts` import/tag and `@/lib/AuthContext` `AuthProvider`; keep only `@/context/AuthContext` `AuthProvider` |
| `frontend/src/routes/_authed.jsx` | 2, 6–7 | Gates `/_authed/*` with Base44 `requireSignedIn` & `AuthGateError` | Replace `beforeLoad` with local session check (`readSession()`) or pass-through (preserving `<Outlet />` + `RequireRole` guards; redirect unauthenticated `/app*` & `/admin*` to `/login`) |
| `frontend/src/routes/_authed/index.jsx` | 9 | Redirects unauthenticated `/` to `/portal-login` | Redirect to `/login` |
| `frontend/src/routes/_authed/portal-login.jsx` | 1–7 | Serves `pages/Login` at `/portal-login` | Redirect to `/login` (so old bookmarks still work) or render `pages/Login` |
| `frontend/src/routes/login.jsx` | 5 | Lazy-loads Base44 `components/auth/LoginPage` at `/login` | Lazy-load `@/pages/Login` (default export) at `/login`, with `head` title `"Sign in · BioAssist AI"` |
| `frontend/src/routes/register.jsx` | 1–6 | Base44 `/register` route | Delete file (or redirect to `/login`) |
| `frontend/src/routes/forgot-password.jsx` | 1–9 | Base44 `/forgot-password` route | Delete file |
| `frontend/src/routes/reset-password.jsx` | 1–9 | Base44 `/reset-password` route | Delete file |
| `frontend/src/routes/mfa.jsx` | 1–6 | Base44 `/mfa` route | Delete file |
| `frontend/src/start.js` | 1–10 | Registers `base44RequestMiddleware`, `authMiddleware`, `errorCapture*Middleware` | Remove Base44/error-capture middleware (or simplify to plain `createStart(() => ({}))`) |
| `frontend/src/server.js` | 1–15 | Base44 managed worker entry importing `error-capture.server` | Replace with plain `createStartHandler(defaultStreamHandler)` (or remove if TanStack Start default entry suffices) |
| `frontend/src/api/base44Client.js` | 1–6 | Creates Base44 SDK client using `appId`, `appBaseUrl`, `functionsVersion` | Delete (nothing in app UI imports it once `src/lib/AuthContext.jsx` & `src/components/auth/*` are removed), OR replace internals with local mock client if requested |
| `frontend/src/lib/app-params.js` | 1–21 | Reads `VITE_BASE44_APP_ID`, `VITE_BASE44_FUNCTIONS_VERSION`, `VITE_BASE44_APP_BASE_URL`, `base44_access_token` | Delete file |
| `frontend/src/lib/AuthContext.jsx` | 1–70 | Base44 platform `AuthContext` (`base44.auth.hasToken`, `base44.auth.me`, `logout`, `redirectToLogin`) | Delete file |
| `frontend/src/lib/auth-middleware.js` | 1–60 | Base44 server middleware (`createClientFromRequest`, `getAccessToken`, `context.getBase44()`) | Delete file |
| `frontend/src/lib/authMfa.js` | 1–53 | Base44 MFA & `/api/apps/${appId()}/...` fetch | Delete file |
| `frontend/src/lib/authMfaFlow.js` | 1–148 | Base44 MFA challenge/PKCE/OAuth/SSO flow | Delete file |
| `frontend/src/lib/authReturnTo.js` | 1–57 | Return URL helper for Base44 auth pages | Delete file |
| `frontend/src/lib/ai.server.js` | 1–11 | Base44 AI gateway adapter (`base44.asServiceRole.aiGateway`) | Delete file |
| `frontend/src/lib/error-capture.js` | 1–38 | Base44 managed error-capture middleware | Delete file |
| `frontend/src/lib/error-capture.server.js` | 1–181 | Base44 error-capture Cloudflare reporter (`_b44_error`, `x-b44-feed-context`) | Delete file |
| `frontend/src/components/auth/*` (15 files) | all | Base44 platform auth screens (`AuthGate`, `AuthLayout`, `ConsentPage`, `ForgotPasswordPage`, `GoogleIcon`, `LoginPage`, `MfaFlow`, `MfaManage`, `MfaMethodSetup`, `MfaPage`, `MfaParts`, `parts`, `RegisterPage`, `ResetPasswordPage`, `UserNotRegistered`) | Delete unused `src/components/auth/` folder |
| `frontend/src/components/ui/image-helpers.js` | 1, 3 | `VITE_BASE44_MEDIA_HOST`, `"media.base44.com"` | **Flagged**: inside `src/components/ui/` (protected by rule) and unused anywhere in app — confirm whether to remove or leave |
| `frontend/src/components/ui/image.jsx` | 15 | Doc comment mentioning `media.base44.com` | **Flagged**: inside `src/components/ui/` — confirm whether to remove or leave |
| `frontend/src/components/ui/responsive-image.jsx` | 19–20 | `data-base44-image`, `data-base44-image-src` attributes | **Flagged**: inside `src/components/ui/` — confirm whether to remove or leave |
| `frontend/src/components/ui/use-responsive-image.jsx` | 19–20 | `"base44:image-replace"` event listener | **Flagged**: inside `src/components/ui/` — confirm whether to remove or leave |
| `frontend/src/api/client.js` | 39 | Redirects 401 to `"/portal-login"` | Change line 39 to `redirectTo("/login")` |
| `frontend/src/components/layout/RequireRole.jsx` | 27 | Navigates unauthenticated user to `"/portal-login"` | Change to `"/login"` |
| `frontend/src/components/layout/Topbar.jsx` | 21 | Navigates after logout to `"/portal-login"` | Change to `"/login"` |
| `frontend/src/components/layout/PortalShell.jsx` | 74 | Navigates after command-palette sign out to `"/portal-login"` | Change to `"/login"` |
| `frontend/src/pages/Forbidden.jsx` | 33, 42, 53 | Fallback / sign-out / back links point to `"/portal-login"` | Change to `"/login"` |
| `frontend/src/pages/UiKit.jsx` | 34 | Fallback link points to `"/portal-login"` | Change to `"/login"` |
| `frontend/src/mocks/auth.js` | 8, 16, 27–44 | Uses `distributor@biorad.demo` / `admin@biorad.demo`; no role normalization | Update demo emails to `distributor@demo.com` / `admin@demo.com` (and optionally accept `@biorad.demo` alias or map old roles `"admin"`->`"ADMIN"`, `"user"`->`"DISTRIBUTOR"`) |
| `frontend/src/components/login/LoginForm.jsx` | 12–13 | `DEMO` constants use `distributor@biorad.demo` / `admin@biorad.demo` | Update to `distributor@demo.com` / `admin@demo.com` |
| `frontend/src/mocks/data.js` & `src/mocks/chat.js` | all | In-memory mock arrays (reset on page reload) | Back with a `localStorage` persistence store (seeded from current fixtures) |
| `frontend/src/api/chat.js` | 53–81 | Returns `{ content, abstained, suggest_ticket, sources }` without `answer` or `document` field on sources | Return `answer: result.answer` alongside `content` and include `document: source.doc_title` on sources |

---

## 5. Exact Files to Create, Edit, or Delete in Phase 2

### Create
- `frontend/.env` and `frontend/.env.example` (`VITE_API_BASE_URL=http://localhost:8000/api`, `VITE_USE_MOCK=true`)
- `frontend/src/mocks/storage.js` (localStorage-backed persistence helper for mock data collections)
- `docs/CONTRACT_GAPS.md` (documenting integrations/mock gaps, e.g. `chat.js` `answer` vs `content` and `document` vs `doc_title`, document OCR analysis, manual upload pipeline)
- `docs/API_CONTRACT.md` (documenting the REST contract expected by `src/api/client.js` and domain modules when `VITE_USE_MOCK=false`)

### Edit
- `frontend/package.json` (rename package; remove `@base44/sdk`, `@base44/vite-plugin`, `@cloudflare/vite-plugin`, `wrangler`, and unused `@tanstack/ai*` if `ai.server.js` is removed)
- `frontend/vite.config.js` (remove `base44` and `cloudflare` plugins)
- `frontend/eslint.config.js` & `frontend/jsconfig.json` (remove `.wrangler` references)
- `frontend/src/start.js` & `frontend/src/server.js` (strip Base44/Cloudflare middleware and error capture)
- `frontend/src/routes/__root.jsx` (remove `Base44Scripts` and `@/lib/AuthContext` `AuthProvider`)
- `frontend/src/routes/_authed.jsx` (replace Base44 `AuthGate` with local session check redirecting to `/login` when needed)
- `frontend/src/routes/_authed/index.jsx` (redirect unauthenticated `/` to `/login`)
- `frontend/src/routes/_authed/portal-login.jsx` (redirect to `/login`)
- `frontend/src/routes/login.jsx` (render `@/pages/Login`)
- `frontend/src/api/client.js` (401 redirects to `/login`)
- `frontend/src/api/auth.js` & `frontend/src/context/AuthContext.jsx` (normalize role strings -> `"DISTRIBUTOR"` / `"ADMIN"`)
- `frontend/src/api/chat.js`, `src/api/admin.js`, `src/api/dashboard.js`, `src/api/documents.js`, `src/api/onboarding.js`, `src/api/products.js`, `src/api/tickets.js` (persist mock state to `localStorage`, ensure 300–600ms delay, and return `{ answer, sources: [{ document, page, snippet }], abstained, suggest_ticket }` on chat answers while preserving existing UI fields)
- `frontend/src/mocks/auth.js`, `frontend/src/mocks/data.js`, `frontend/src/mocks/chat.js` (use `distributor@demo.com` / `admin@demo.com`, role normalization, `localStorage` persistence)
- `frontend/src/components/login/LoginForm.jsx` (update `DEMO` credentials to `distributor@demo.com` / `admin@demo.com` — no markup/CSS changes)
- `frontend/src/components/layout/RequireRole.jsx`, `Topbar.jsx`, `PortalShell.jsx`, `src/pages/Forbidden.jsx`, `src/pages/UiKit.jsx` (change `/portal-login` navigation targets to `/login`)
- `frontend/src/routeTree.gen.ts` (auto-regenerated by TanStack Router plugin on `vite dev` / `vite build` after removing unused Base44 auth routes)

### Delete (last, after app works)
- `frontend/wrangler.jsonc`
- `frontend/base44/` (entire folder)
- `frontend/src/api/base44Client.js`
- `frontend/src/lib/AuthContext.jsx`, `app-params.js`, `auth-middleware.js`, `authMfa.js`, `authMfaFlow.js`, `authReturnTo.js`, `ai.server.js`, `error-capture.js`, `error-capture.server.js`
- `frontend/src/components/auth/` (15 Base44 platform auth files)
- `frontend/src/routes/register.jsx`, `forgot-password.jsx`, `reset-password.jsx`, `mfa.jsx`
- *(Pending user confirmation)* Unused Base44 image helper files in `frontend/src/components/ui/`: `image-helpers.js`, `image.jsx`, `responsive-image.jsx`, `use-responsive-image.jsx`

---

## 6. Questions / Confirmations Needed Before Phase 2

1. **`src/components/ui/` Base44 image helpers**: The hard rule says *"Do NOT edit src/components/ui (shadcn)"*, while the Done criteria require *"Searching 'base44' (case-insensitive) across frontend/ returns zero matches"*. Four unused files inside `src/components/ui/` (`image-helpers.js`, `image.jsx`, `responsive-image.jsx`, `use-responsive-image.jsx`) are Base44-added (not standard shadcn primitives) and contain `media.base44.com`, `VITE_BASE44_MEDIA_HOST`, `data-base44-image`, and `base44:image-replace`. Should I delete those 4 unused files (or leave `src/components/ui/` untouched)?
2. **TanStack Start vs. Cloudflare Vite plugin**: Deleting `wrangler.jsonc` requires removing `@cloudflare/vite-plugin` from `vite.config.js` (and `cloudflare:workers` from `src/lib/error-capture.server.js`) so Vite runs standalone with `@tanstack/react-start/plugin/vite` + `@vitejs/plugin-react`. Confirm you want `@cloudflare/vite-plugin` and `wrangler` removed as part of removing `wrangler.jsonc`.
3. **`@tanstack/ai*` packages**: `npm install` currently fails without `--legacy-peer-deps` due to `@tanstack/ai@0.54.0` vs `@tanstack/ai-openai@0.22.8`. They are only used by Base44's `src/lib/ai.server.js`. Confirm removing `@tanstack/ai`, `@tanstack/ai-openai`, and `@tanstack/ai-react` from `package.json` when deleting `ai.server.js` so `npm install` passes cleanly without flags.
