---
description: Replace one Base44 dependency area at a time
---
1. Read .agent/rules/frontend-guard.md and docs/FRONTEND_AUDIT.md.
2. Run `git status`; the tree must be clean. If not, stop.
3. Do ONLY the area I name (for example: auth, products, tickets).
4. List files to touch, then make minimal edits.
5. Run `npm run build` and report the result.
6. Tell me how to test it manually in the browser (3 to 5 steps).
7. Do not commit. Wait for my confirmation.