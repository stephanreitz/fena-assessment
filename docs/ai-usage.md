# AI-assisted development

§8.7 / §4 — AI proposes; I decide and verify. I only keep code I can explain.
Business rules go Red/Green so correctness does not rely on trusting generation.

Types below: **correction** (I caught a mistake), **question/research**,
**decision** (I often chose differently), **generation**.

| # | Type | Stage | What happened | What I did |
| - | ---- | ----- | ------------- | ---------- |
| 1 | Generation | Planning | Asked for a plan covering the PDF with open points as discussion items | Reviewed; chose vertical slices and the decision IDs |
| 2 | Decision | Planning | AI wanted email before the catalogue | Rejected; anonymous browse + currency alert at checkout |
| 3 | Correction | Planning | AI treated work days as a weekend | Challenged it; redistributed the calendar |
| 4 | Question | Requirements | Where does the PDF provide seed data? | Confirmed only structures; recruiter: make assumptions → own seed |
| 5 | Correction | Requirements | AI presented its own “staff view” wording as if from the PDF | Demanded the quote; chose customer-facing email stand-in instead |
| 6 | Correction | Implementation | Unpinned `prisma` install pulled an RC and broke | Pinned `prisma@^7.10.1`; also fixed `@types/node` vs Node 22 |
| 7 | Decision | Review | AI offered Playwright for §7 | Kept Vitest + PG races; no browser E2E |

Stages covered: planning, requirements/research, implementation, review. More
detail lived in private sprint notes; this file is the curated sample for delivery.
