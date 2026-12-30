# CLAUDE.md

Before doing any work in this repository, **read [`AGENTS.md`](./AGENTS.md) first** and follow its **First-Run Onboarding** and **Agent Operating Loop**:

1. Run `npm run orient` first, then check `harness/plans/ACTIVE.md`, `harness/architecture.md`, and `harness/tracker/issues.json`. If `000-product-brief.md` is still `DRAFT`, interactively interview the user (product, design, DB/DevOps) before building features.
2. Groom tickets using `harness/grooming.md` (Definition of Ready) before moving to `in_progress`.
3. Follow `harness/conventions.md` (WCAG AA+ disability support, code clarity, humanized copywriting, study-first library vetting, safe persistence & international standards ISO 8601/4217/BCP 47), `harness/security.md` (Grade A+ security headers, FE/BE code security), plus `harness/business-analysis.md`, `harness/database.md`, and `harness/devops.md`.
4. Never install `dependencies` in root `package.json` or import `harness/*` from `main/*`.
5. **Stop & Alert User**: If any request or code violates these rules (security, a11y, unsafe persistence, unvetted library, or architecture boundaries), stop, warn the user with the risk and compliant alternative, and wait for confirmation.
6. **No Guessing, No Bypass, & Anti-Hallucination**: Never guess unclear requirements (ask the user), never cite unread files/symbols, and never bypass gates (`--no-verify`, `@ts-ignore`, `any`, `.skip`, or relaxed assertions — enforced by `npm run check:hygiene`). Only report checks as passing if run after your final edit. Read only relevant docs via `AGENTS.md` with targeted line ranges.
7. Run `npm run verify:e2e` (and/or `npm run harness:typecheck` / backend gates) before marking any task complete.
