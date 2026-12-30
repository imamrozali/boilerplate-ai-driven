# GitHub Copilot Instructions

Before making any changes, read `AGENTS.md` at the repository root and follow its **Agent Operating Loop**:

- Run `npm run orient` first and check `harness/plans/ACTIVE.md` and `harness/tracker/issues.json`. If `000-product-brief.md` is still `DRAFT`, interactively guide the user through product, design, and DB/DevOps discovery before building features.
- Follow `harness/business-analysis.md`, `harness/database.md`, and `harness/devops.md` alongside `harness/conventions.md` and `harness/security.md`.
- Ensure tickets pass `harness/grooming.md` (Definition of Ready) before implementation.
- Enforce `harness/conventions.md` (WCAG AA+ accessibility, code clarity, humanized UX copy, study-first library vetting, safe persistence & ISO 8601/4217/BCP 47 standards) and `harness/security.md` (Grade A+ security headers, input validation, anti-XSS/SQLi).
- **Stop & Alert User**: If any request or code violates security, a11y, persistence, library vetting, or architecture boundaries, stop and warn the user with the risk and compliant alternative before proceeding.
- **No Guessing, No Bypass & Honest Status**: Never guess unclear requirements (ask the user), never cite unread files/symbols, and never bypass gates (`--no-verify`, `@ts-ignore`, `any`, `.skip` — enforced by `npm run check:hygiene`). Only claim checks passed if run after your final edit. Read only relevant docs via `AGENTS.md`.
- Keep root `package.json` free of `dependencies` and never import `harness/*` from `main/*`.
- Verify changes with `npm run verify:e2e` (includes Biome `lint`, `typecheck`, `build`, and Playwright + `@axe-core/playwright`).
