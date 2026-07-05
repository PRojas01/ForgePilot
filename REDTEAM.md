# RedTeam Audit & Replan

## Kill Chain Summary

| # | Severity | Issue | Status |
|---|----------|-------|--------|
| 1 | CRITICAL | `forgepilot init my-factory` doesn't accept args | FIXED |
| 2 | CRITICAL | `forgepilot --version` throws "Unknown command" | FIXED |
| 3 | CRITICAL | README `forgepilot install agent ...` doesn't work | FIXED |
| 4 | CRITICAL | `installer.sh` hardcodes `/home/master/ForgePilot` | FIXED |
| 5 | CRITICAL | Docker Compose build context wrong | FIXED |
| 6 | CRITICAL | Competition table uses `Math.random()` | FIXED |
| 7 | CRITICAL | ~85% components are just markdown | REPLANNED |
| 8 | HIGH | Web API re-scans filesystem on every request | FIXED |
| 9 | HIGH | Python adapters eager import crashes | FIXED |
| 10 | HIGH | S7 adapter blocks event loop | FIXED |
| 11 | HIGH | `loop.js` refs non-existent `lib/logger` | FIXED |
| 12 | HIGH | Architecture doc describes vaporware | FIXED |
| 13 | HIGH | `auto-install.sh` installs wrong package | FIXED |
| 14 | MED | `forgepilot install` silently overwrites | FIXED |
| 15 | MED | Dead domains | FIXED |
| 16 | MED | SPA search no debounce | FIXED |
| 17 | MED | `marked` dep unused | FIXED |
| 18 | LOW | `__pycache__` not gitignored | FIXED |
| 19 | LOW | No `.dockerignore` | FIXED |
| 20 | LOW | No lockfile | FIXED |
