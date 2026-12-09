# AI-assisted development

§8.7 / §4 — AI is a tool, not the author of the solution. **I own every decision
and every line that ships.**

**How I keep ownership**

- AI proposes; **I choose** (or reject) and I can explain why.
- I only merge code I have **read and can defend** in review or interview.
- Money, stock, coupons, status and expiry go **Red/Green** so tests — not
  generation — prove the rule.
- When AI is wrong or over-builds, I **stop it**, ask for the source, or cut the
  scope (examples below).
- Shared docs stay short; private notes stay out of the delivery package.

Types in the table: **correction** (I caught a mistake), **question/research**
(I drove the inquiry), **decision** (I picked a different path), **generation**
(AI drafted; I shaped and kept only what I accepted), **review** (I filtered
another model’s advice).

| # | Type | Stage | What AI did / suggested | What I owned |
| - | ---- | ----- | ----------------------- | ------------ |
| 1 | Generation | Planning | Draft plan of the PDF with open points | I reviewed it, chose **vertical slices**, and defined the decision IDs I would track |
| 2 | Decision | Planning | Identify by email **before** browsing the catalogue | I **rejected** that; I kept anonymous browse and a currency alert only at checkout |
| 3 | Correction | Planning | Treated work days as a weekend in the calendar | I **challenged** the dates and redistributed the sprint calendar myself |
| 4 | Question | Requirements | — (I asked where seed data lives in the PDF) | I confirmed the PDF gives **structures only**; after recruiter guidance I **owned** the seed assumptions |
| 5 | Correction | Requirements | Presented “staff view” wording as if quoted from the PDF | I **demanded the quote**, it was not there; I chose a customer-facing email stand-in instead |
| 6 | Correction | Implementation | Unpinned `prisma` install pulled an RC and broke the build | I **pinned** `prisma@^7.10.1` and fixed `@types/node` for Node 22 |
| 7 | Decision | Review | Offered Playwright for §7 coverage | I **kept** Vitest + real PostgreSQL race tests; no browser E2E on purpose |
| 8 | Review | Review | Another model pushed a dense §8.3 diagram (VPC, full cloud) | I **kept** the high-level Mermaid; I applied only what strengthens §8.3 (node duties, webhook via LB, browser→PSP, legend, async arrows, runtime/secrets/backups) and **skipped** VPC detail |
| 9 | Decision | Review | UI had manual Refresh on order / My orders (our D-18 escape hatch) | I asked whether the brief required it; it does not — I **removed** the buttons and kept poll + focus refetch |
| 10 | Correction | Implementation | Security review found create-order `return {ok:false}` committing stock decrements | I confirmed the Prisma behaviour, insisted on **Red/Green**, and shipped the throw→rollback fix with concurrency tests |
| 11 | Decision | Review | Proposed a managed queue + DLQ, a separate scheduler, and container/secret boxes in the §8.3 diagram | I **cut the moving parts**: PostgreSQL is the queue (outbox + `SKIP LOCKED`), one job process runs the interval jobs, and the managed pieces stay only in the production target |
| 12 | Decision | Implementation | Prisma stayed as the default data layer (generated client, CLI, config file) | I **replaced** it with `pg` and explicit SQL behind a `Database` port: fewer couplings, no generated types in the domain, and the three high `npm audit` findings (CLI only) went away. I accepted writing the SQL and the migration runner myself |
| 13 | Correction | Review | The diagram showed queue, DLQ, scheduler, containers and secrets that the code does not have | I required the diagram to **match the code**: one view for what runs today, and a separate production-target view for what is still to build |

Stages covered: planning, requirements/research, implementation, review, and
finding/fixing issues. This file is a curated sample for delivery — not a full
chat log. No real personal data or secrets.
