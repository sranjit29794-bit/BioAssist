---
description: Read-only audit of the Base44 frontend. Makes NO code changes.
---
1. Do not edit, create or delete any file except docs/FRONTEND_AUDIT.md and
   docs/CONTRACT_GAPS.md.
2. Map the project: folder tree, routes (router file), layouts, pages,
   shared components, contexts, and the package.json dependencies.
3. Find EVERY Base44 dependency: search for "base44", "@base44", "entities",
   "integrations", "auth.me", "redirectToLogin", "isAuthenticated",
   "UploadFile", "InvokeLLM", "functions.invoke", and any Base44 vite plugin
   or app-params/appId usage. List file, line and what it does.
4. Describe the current auth flow step by step (how login, logout, route
   protection and user/role are handled).
5. For each page, list which data it reads/writes (entity names and fields)
   and compare with docs/API_CONTRACT.md.
6. Write findings to docs/FRONTEND_AUDIT.md with sections: Structure, Base44
   dependencies (table), Auth flow, Data per page, Risks, Suggested migration
   order.
7. Write every mismatch between UI data needs and our contract to
   docs/CONTRACT_GAPS.md.
8. Stop and wait for my review. Do not start migrating.