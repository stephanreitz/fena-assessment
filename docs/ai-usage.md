# AI-assisted development

§8.7 / §4. I used AI throughout the assessment: to plan, research, implement,
review and fix. AI drafted much of the code; I set the direction, checked the
output and decided what shipped. Every decision in this repository is one I can
explain.

## How I worked with AI

- **Plan before code.** I had AI read the brief and list the open points. I
  chose the assumptions myself and recorded them in
  [decisions.md](decisions.md).
- **Ask for the source.** When AI presented something as a requirement, I asked
  for the quote from the brief. When there was none, I made the call myself
  (#5).
- **Tests prove the rules, not the generator.** Pricing, VAT, coupons, stock,
  status and expiry were done test-first (Red/Green). Races run against a real
  PostgreSQL rather than mocks (#10).
- **Cut what is not needed.** AI often proposed more infrastructure than the
  brief asks for. I kept the solution to one database, one API process and one
  job process (#8, #11, #12, #13).
- **Review with a second opinion.** I used another model and an evaluator-style
  pass to review the work. I applied only the points I could justify (#8, #14).
- **Approve changes one by one.** I asked AI to explain the practical impact of
  each proposal before approving it, and kept changes small and local (#14).

## Representative interactions

Types: **correction** (I caught a mistake), **question** (I drove the
inquiry), **decision** (I chose a different path), **generation** (AI drafted;
I kept only what I accepted), **review** (I filtered review advice).

| #   | Type       | Stage          | What AI did / suggested                                                                                                                                                                                                                                            | What I did                                                                                                                                                                                                                                                                   |
| --- | ---------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Generation | Planning       | Draft plan of the brief with open points                                                                                                                                                                                                                           | I reviewed it, chose **vertical slices**, and kept a decision log for every assumption                                                                                                                                                                                       |
| 2   | Decision   | Planning       | Identify by email **before** browsing the catalogue                                                                                                                                                                                                                | I **rejected** that; I kept anonymous browsing and a currency alert only at checkout                                                                                                                                                                                         |
| 3   | Correction | Planning       | Treated work days as a weekend in the calendar                                                                                                                                                                                                                     | I **challenged** the dates and redistributed the schedule myself                                                                                                                                                                                                             |
| 4   | Question   | Requirements   | — (I asked where the seed data is in the brief)                                                                                                                                                                                                                    | I confirmed the brief gives **structures only**; after recruiter guidance I **owned** the seed assumptions                                                                                                                                                                   |
| 5   | Correction | Requirements   | Presented “staff view” wording as if quoted from the brief                                                                                                                                                                                                         | I **asked for the quote**; it was not there. I chose a customer-facing email stand-in instead                                                                                                                                                                                |
| 6   | Correction | Implementation | An unpinned `prisma` install pulled a release candidate and broke the build                                                                                                                                                                                        | I **pinned** the version and fixed `@types/node` for Node 22                                                                                                                                                                                                                 |
| 7   | Decision   | Review         | Offered Playwright for §7 coverage                                                                                                                                                                                                                                 | I **kept** Vitest + real PostgreSQL race tests; no browser E2E on purpose                                                                                                                                                                                                    |
| 8   | Review     | Review         | Another model pushed a dense §8.3 diagram (VPC, full cloud)                                                                                                                                                                                                        | I **kept** the high-level diagram and applied only what strengthens §8.3 (component duties, webhook via LB, browser→PSP, legend, async arrows, secrets/backups); I **skipped** the VPC detail                                                                                |
| 9   | Decision   | Review         | The UI had manual Refresh buttons on the order pages                                                                                                                                                                                                               | I checked whether the brief required them; it does not. I **removed** them and kept polling + refetch on focus                                                                                                                                                               |
| 10  | Correction | Implementation | A security review found that a rejected create-order still committed its stock decrements                                                                                                                                                                          | I confirmed the behaviour, insisted on **Red/Green**, and shipped the throw→rollback fix with concurrency tests                                                                                                                                                              |
| 11  | Decision   | Review         | Proposed a managed queue + DLQ, a separate scheduler, and container/secret boxes in the diagram                                                                                                                                                                    | I **cut the moving parts**: PostgreSQL is the queue (outbox + `SKIP LOCKED`), one job process runs the interval jobs, and managed services appear only in the production target                                                                                              |
| 12  | Decision   | Implementation | Prisma stayed as the default data layer (generated client, CLI, config file)                                                                                                                                                                                       | I **replaced** it with `pg` and explicit SQL: fewer couplings, no generated types in the domain, and the three high `npm audit` findings (CLI only) went away. I accepted writing the SQL and the migration runner myself                                                    |
| 13  | Correction | Review         | The diagram showed a queue, DLQ, scheduler, containers and secrets that the code does not have                                                                                                                                                                     | I required the diagram to **match the code**: one view of what runs today, and a separate production-target view of what is still to build                                                                                                                                   |
| 14  | Review     | Pre-delivery   | I asked AI to review the whole repository as the evaluator would, against the brief, **without changing anything**. It listed 13 points (e.g. private notes referenced in comments, a §7.1 rule with no test, status rules outside the domain, unvalidated config) | I asked for the **practical impact** of each point I was unsure about, then approved them one by one. The refund rule moved into the domain test-first (Red/Green), and the duplicate-email risk is documented as a known limitation rather than solved with extra machinery |

## What I learned

- AI was most useful for drafting plans, writing tests for race conditions, and
  reviewing finished work.
- It needed the closest supervision on scope, where it tended to add
  infrastructure, and on facts, where it presented assumptions as requirements
  and miscounted dates.
- Asking "where does the brief say that?" and "what breaks if we don't?" kept
  the solution simple.

This is a curated sample, not a full chat log. It contains no personal data or
secrets.
