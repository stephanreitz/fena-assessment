# AI-Assisted Development

How AI is used in this project (assessment §4 and §8.7). The final version is
curated before delivery: no sensitive or unrelated personal data.

## Working principles

- AI proposes; I decide. Every non-trivial choice is discussed first and recorded in [decisions.md](decisions.md) with its reasons.
- I read and can explain all generated code. Anything I cannot explain is simplified or removed.
- Business rules are written as tests first (Red/Green) so correctness does not depend on trusting the generated implementation.
- AI is also used as a reviewer and as a research partner: I question it, ask for sources in the assessment text, and challenge its recommendations.

## What is recorded

Each entry has a type, so the log shows how I steer the AI and not only what it produced:

- **Correction:** the AI was wrong or overreached and I caught it.
- **Question / research:** I probed the AI to understand a point or investigate a topic, and what changed afterwards.
- **Decision:** the AI recommended, I decided (often differently).
- **Generation:** the AI produced something I then reviewed.

Stages follow the assessment: requirements and planning, research, implementation, review and validation, finding and fixing issues.

## Representative interactions

| #   | Type                | Stage          | What happened                                                                                                                                                             | Outcome / what I checked or changed                                                                                                                                                                                                                               |
| --- | ------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Generation          | Planning       | Gave the assessment and my notes; asked for a plan covering every point with concise docs and open points as discussion items                                             | ~60 requirements traced to decisions; 22 business assumptions and 25 technical decisions listed; I reviewed the plan and chose the sprint structure (vertical slices)                                                                                             |
| 2   | Decision            | Planning       | Catalogue prices depend on the customer's currency but the email is only required at order creation. AI recommended asking for the email before the catalogue             | I disagreed (it can reduce purchases) and chose anonymous browsing with a currency-change alert at checkout; the AI then detailed the edge cases (A-02)                                                                                                           |
| 3   | Correction          | Planning       | AI planned two sprints on dates it called a weekend, but they were work days; I questioned it                                                                             | AI admitted the calendar error; the plan was redistributed around my real availability                                                                                                                                                                            |
| 4   | Question / research | Requirements   | I asked where the assessment says the initial data is provided and whether to ask or mock it                                                                              | AI quoted §6 and showed only structures are given; I asked the recruiter, who said to make assumptions; own seed with edge cases (A-20)                                                                                                                           |
| 5   | Question / research | Requirements   | I asked why a product could lack a price in the selected currency                                                                                                         | AI pointed to the optional `gbpMinor`/`eurMinor` fields (§6.2) as a business rule hidden in the data; products without a price are shown disabled (A-05)                                                                                                          |
| 6   | Question / research | Research       | I asked what VAT means, whether it is Brazil's IVA, and what `abandonedOrdersCount` is for                                                                                | AI explained VAT versus Brazilian taxes and the business use of the counters; I switched all docs to the term VAT and parked the counter rules for S3 (A-13)                                                                                                      |
| 7   | Correction          | Requirements   | AI presented its own wording ("internal view, no authentication in this assessment") as if it came from the PDF. I asked where the assessment says it                     | AI admitted it was its own suggestion and compared the actual §7 wording; I rejected a staff view, since it conflicts with the assessment, and decided a customer-facing system with email as the stand-in for the authenticated customer (A-01)                  |
| 8   | Question / research | Requirements   | I asked what a "high-level architecture diagram" is and what "choice of test scenarios over coverage" means                                                               | AI explained both; testing and the diagram became explicit planned topics (D-19, D-23)                                                                                                                                                                            |
| 9   | Correction          | Implementation | AI proposed `npm install prisma` without a version. I ran it and pasted the failure (`Cannot read properties of null`)                                                    | AI read the npm log: the unpinned install had pulled an 8.0 release candidate, mismatched with the client (7.10). Pinned `prisma@^7.10.1`; AI also spotted `@types/node` 26 on a Node 22 project and fixed it. Lesson: pin versions explicitly (D-07b)            |
| 10  | Decision            | Implementation | `npm install` reported 3 high vulnerabilities and suggested `audit fix --force`. AI proposed reading the report first (`npm audit`, read-only) instead of forcing the fix | AI traced them to one ReDoS in `effect`, used only by the Prisma CLI, and showed the forced fix would downgrade Prisma to 6.12. I reviewed the reasoning, accepted the risk and had it documented (dev-only tool, no external input); to re-check before delivery |
