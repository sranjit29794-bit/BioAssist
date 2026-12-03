---
description: Verify frontend is healthy after changes
---
1. Run `npm run build`; report errors and warnings.
2. Search for leftover imports of "@base44" and report file/line (expected
   count goes down after each migration step).
3. Search for direct axios/fetch calls outside src/api and report them.
4. Report `git diff --stat` so I can see how many files changed.