# Decisions and Assumptions

Single log of every business assumption (`A-xx`) and technical decision (`D-xx`).
An entry is written **when it is decided**, never before, and always with its
reason. The questions still open live in the sprint plan.

> Written in English. Delivery packaging: see D-01 (README is the primary path;
> this file stays as the full A-xx / D-xx log).

**Status:** `Open` (to discuss) · `Proposed` (suggested, not confirmed) ·
`Decided` · `Superseded`.

## Entry template

```md
### X-00 — Title

- **Status:** Decided (YYYY-MM-DD)
- **Context:** what forces a decision; which requirement (`requirements.md` ID).
- **Options:** the realistic alternatives.
- **Decision:** what we do.
- **Why:** the reasons that made it win.
- **Trade-offs / limitations:** what we accept; what would change our mind.
```

## Index

### Business assumptions

| ID   | Topic                                                              | Sprint  | Status                             |
| ---- | ------------------------------------------------------------------ | ------- | ---------------------------------- |
| A-01 | Who uses the UI; identification by email without authentication    | S1      | Decided                            |
| A-02 | Browsing the catalogue before the customer (and currency) is known | S1      | Decided                            |
| A-03 | Source of delivery country, currency and VAT (customer record)     | S1      | Decided                            |
| A-04 | VAT rates for GB and IE                                            | S2      | Decided                            |
| A-05 | Product without a price in the customer's currency                 | S1      | Decided                            |
| A-06 | Stock: when reserved/released; selling out of stock                | S2      | Decided                            |
| A-07 | Coupon eligibility rules                                           | S2      | Decided                            |
| A-08 | Discount calculation, order of discount and VAT, rounding          | S2      | Decided                            |
| A-09 | Quantities, line items, duplicates, limits                         | S2      | Decided                            |
| A-10 | Order and payment statuses (state machines)                        | S2      | Decided                            |
| A-11 | Failed payment attempt: retry, history                             | S3      | Decided                            |
| A-12 | Expiration: effects and boundaries                                 | S3      | Decided                            |
| A-13 | `completedOrdersCount` / `abandonedOrdersCount` semantics          | S3      | Decided                            |
| A-14 | Confirmation email: content and rules                              | S4      | Decided                            |
| A-15 | Email retry policy and permanent failure                           | S4      | Decided                            |
| A-16 | Refund eligibility and effects                                     | S4      | Decided                            |
| A-17 | Order list: pagination and filters (scope settled by A-01)         | S5      | Decided                            |
| A-18 | Order review: preview vs detail; price snapshot                    | S2      | Decided (see A-02 flow, steps 5–6) |
| A-19 | Extending the provided data structures; what Orders may write      | S1      | Decided                            |
| A-20 | Initial data (not provided in the PDF)                             | S1      | Decided                            |
| A-21 | Explicit out-of-scope list and known limitations                   | S0 → S7 | Decided (v1; polish S7)            |
| A-22 | UI and email language; currency formatting                         | S1      | Decided                            |

### Technical decisions

| ID    | Topic                                                                                         | Sprint  | Status                       |
| ----- | --------------------------------------------------------------------------------------------- | ------- | ---------------------------- |
| D-01  | Documentation set and what is shared                                                          | S0 → S7 | Decided (reconfirm at delivery) |
| D-02  | Git workflow and TDD scope                                                                    | S0      | Decided                      |
| D-03  | Language policy                                                                               | S0      | Decided                      |
| D-04  | Plan as vertical slices; "no over-engineering" as tie-breaker                                 | S0      | Decided                      |
| D-05  | Repository layout and package manager                                                         | S1      | Decided                      |
| D-06  | Backend framework and validation                                                              | S1      | Decided                      |
| D-07a | Database engine                                                                               | S1      | Decided                      |
| D-07b | Data access and migrations                                                                    | S1      | Decided                      |
| D-08  | Process topology: API vs worker(s)                                                            | S1      | Decided                      |
| D-09  | Asynchronous mechanism (queue)                                                                | S1      | Decided                      |
| D-10  | Expiration mechanism and multi-instance safety                                                | S3      | Decided                      |
| D-11  | Email delivery: outbox, retries, simulated provider                                           | S4      | Decided                      |
| D-12  | Payment simulation design                                                                     | S3      | Decided                      |
| D-13  | Refund processing simulation                                                                  | S4      | Decided                      |
| D-14  | Concurrency and consistency (stock, status transitions)                                       | S2      | Decided                      |
| D-15  | Money and VAT implementation                                                                  | S2      | Decided                      |
| D-16  | API conventions (identity, money, errors, idempotency); endpoints are designed in each sprint | S1      | Decided                      |
| D-17  | Frontend stack and responsive approach                                                        | S1      | Decided                      |
| D-18  | Keeping statuses fresh in the UI                                                              | S3 → S5 | Decided                            |
| D-19  | Test strategy and priority scenarios                                                          | S1 → S6 | Decided                      |
| D-20  | Tooling and CI                                                                                | S1      | Decided                      |
| D-21  | Local run experience and seed command                                                         | S1      | Decided                      |
| D-22  | Minimum observability                                                                         | S5      | Decided                      |
| D-23  | Target production architecture and diagram format                                             | S1 → S7 | Decided                      |
| D-24  | Production readiness list                                                                     | S7      | Decided                      |
| D-25  | How AI usage is recorded and reviewed                                                         | S1      | Decided                      |

## Decided

### D-01 — Documentation set and what is shared

- **Status:** Decided (2026-12-03); delivery packaging confirmed S7 (2026-12-07).
- **Context:** the assessment asks for practical, concise documentation (DL-09), but the work also needs private organisation. S7 closes what the evaluator should open first.
- **Options:** publish the full decision log; move `decisions.md` private and distill only into the README; shareable set plus private planning files.
- **Decision (working package for delivery):**
  - **Share / primary path:** `README.md` (setup, demos, Testing, short key decisions & assumptions, A-21 limitations, production readiness pointer, AI pointer) and `docs/architecture.md` (Mermaid + implemented/simulated/to-introduce + readiness after D-24).
  - **Share / optional depth:** `docs/requirements.md` (traceability), `docs/decisions.md` (full A-xx/D-xx log — stays in the repo; not required reading), `docs/ai-usage.md` (curated; README links to it), `AGENTS.md` (agent conventions; not a §8 deliverable).
  - **Private (git-ignored):** everything under `docs/ignore/` (sprint plan, todo, deps notes, checklists).
  - Not carried over from LegalByte: vision, user-flows, backlog, ADR-per-file, etc.
- **Why:** evaluators skim; README + architecture cover §8; keeping `decisions.md` public preserves IDs without forcing a long read. More aggressive privatisation of `decisions.md` remains possible if the final pass finds the repo still too wordy.
- **Trade-offs / limitations:** the decision log is long; the README must carry the short story. Reconfirmed at delivery: keep this split (do not move `decisions.md` private unless a later pass finds the repo still too wordy).

### D-02 — Git workflow and TDD scope

- **Status:** Decided (2026-12-03)
- **Context:** the deadline is 2026-12-11; the LegalByte workflow (full Red/Green everywhere) is too heavy, yet visible discipline is part of the evaluation.
- **Options:** full Red/Green everywhere; light; none.
- **Decision:** one branch per sprint, delivered by Pull Request to `main` (merge commit, no squash). Red/Green TDD commits only for critical business rules (pricing, VAT, coupons, state transitions, expiry). Other code gets tests written alongside.
- **Why:** keeps history readable and the critical rules provably test-first, without paying the cost on glue code.
- **Trade-offs / limitations:** less strict than LegalByte; the "critical" boundary is a judgement call, listed in the sprint plan.

### D-03 — Language policy

- **Status:** Decided (2026-12-03)
- **Context:** the company and evaluators are English-speaking; private working notes are in Portuguese.
- **Decision:** code, commits, shareable docs and `decisions.md` in English; private docs (`docs/ignore/`) in Portuguese. UI language is a separate business decision (A-22).
- **Why:** deliverables must be directly readable by the evaluators; private notes stay in the language that is fastest to think in.
- **Trade-offs / limitations:** none relevant.

### D-04 — Plan as vertical slices; "no over-engineering" as tie-breaker

- **Status:** Decided (2026-12-03)
- **Context:** the assessment evaluates how a feature is carried from requirements to production readiness, penalises complexity without justification, and has a fixed deadline (work days: Dec 4, 6, 7, 8, 9, 10; Dec 11 is contingency and submission only).
- **Options:** layer by layer (all backend, then all frontend); hybrid (backend slices first, whole UI at the end); vertical slices (each sprint delivers API + UI + tests for one business capability).
- **Decision:** vertical slices: catalogue → order creation → payment and expiry → email and refunds → order management → quality → delivery docs. When two options are valid, choose the simpler one and record what would make us revisit it.
- **Why:** each sprint ends with something demonstrable, integration risk appears early, and scope can be cut by slice if time runs out.
- **Trade-offs / limitations:** the UI grows incrementally, so cross-cutting UX consistency needs an explicit pass (S5), and flows that depend on later decisions must be decided before building their slice.

### A-01 — Who uses the system; email as the stand-in for the authenticated customer

- **Status:** Decided (2026-12-04)
- **Context:** the assessment is about the Orders module of an existing project; authentication and access management are out of scope (B-04), yet the customer must provide an email when creating an order (O-02, O-03) and orders must be listable (M-01). §7.1, §7.2 and §7.4 speak of "Customers"; §7.5 is impersonal.
- **Options:** (a) a staff/back-office view of all orders; (b) the customer sees their own orders, identified by email; (c) browser-remembered order ids. A staff role was rejected: the assessment never mentions one and does not allow conflicting with its definitions.
- **Decision:** the system is customer-facing. We assume the existing project already provides authentication and access control, which in production guarantee that a customer only reaches their own data; that is not this module's responsibility. Locally, the **email stands in for the authenticated customer**: the customer is identified by email (A-03) and the identification is kept in the browser. "My orders" lists the orders of the identified customer, with details, statuses and available actions. No staff view and no browser-stored order list.
- **Why:** it follows the assessment's wording (customers act on orders; the email is the only identity mechanism it defines), keeps the module's scope to Orders, and avoids features that exist only to work around the missing login.
- **Trade-offs / limitations:** the email identifies but does not prove ownership, so anyone who knows a customer's email can see and act on that customer's orders, and the email lookup reveals whether an email is a customer. In production the customer id would come from the authenticated session, this lookup would not exist, and listings would be restricted to the owner. Documented as a known limitation and in production readiness.

### A-03 — Source of delivery country, currency and VAT

- **Status:** Decided (2026-12-03)
- **Context:** there is no login or address entry (B-04), yet the order needs a currency (prices are per currency, B-08) and a delivery country (VAT, O-06). The data model has a single country, `Customer.deliveryCountry`, and a single currency, `Customer.orderCurrency`.
- **Options:** (a) take both from the existing customer record found by email; (b) let the customer choose the delivery country at checkout.
- **Decision:** (a). The customer is looked up by email (customers already exist; only their registration is out of scope). The order's delivery country is `deliveryCountry`, its currency is `orderCurrency`, and the VAT rate comes from the delivery country. No address is collected. Both fields are taken from the record independently; no combination (such as GB with EUR) is treated as an error.
- **Why:** it uses exactly the data the assessment provides ("existing data structures reflect existing business rules", B-03), needs no extra input, and keeps VAT and currency consistent with the customer's record.
- **Trade-offs / limitations:**
  - The email identifies the customer but does not prove ownership: there is no password or session, so anyone knowing an email can place an order for that customer.
  - A customer cannot ship to a different country than the one on record.
  - VAT is decided by country only, as the assessment states (all products at the standard rate); actual rates are set in S2 (A-04).
- Settles the identification part of **A-01**; who may see the orders list remains open there.

### D-05 — Repository layout and package manager

- **Status:** Decided (2026-12-04)
- **Context:** the assessment needs a Node/TypeScript backend, a React frontend and a background worker; it accepts "a repository or repositories" (DL-01) and requires clear local setup (DL-02).
- **Options:** two repositories; one repository with a single package; one repository with npm workspaces; heavier monorepo tooling (Nx, Turborepo); pnpm instead of npm.
- **Decision:** one repository using **npm workspaces** with two applications: `apps/api` (HTTP API and worker as different entry points of the same code, see D-08) and `apps/web` (React). No shared package at the start; `packages/shared` is created only when real duplication appears (for example API types used on both sides). npm is the package manager; the Node version is pinned in `.nvmrc` and in `engines`.
- **Why:** a single clone and a single `npm install` give the evaluator the shortest path to run everything; npm ships with Node, so nothing extra is needed; workspaces keep backend and frontend separate without extra tooling.
- **Trade-offs / limitations:** npm is slower and less strict than pnpm; without a shared package, a type used on both sides may be briefly duplicated. Monorepo tools are unnecessary at this size.

### D-06 — Backend framework and validation

- **Status:** Decided (2026-12-04)
- **Context:** the API must be a Node/TypeScript service; input validation (email, quantities, coupon) is critical; structured logs help observability (D-22); the solution must stay simple and easy to explain (I-09).
- **Options:** Express, Fastify, NestJS, Hono; validation with zod.
- **Decision:** **Fastify** with **zod** for validation and types.
- **Why:** Fastify is as simple to start with as Express but has better TypeScript support, built-in request validation and structured logging (pino), and organises code in plugins; zod validates input and derives the TypeScript types from one schema. NestJS adds ceremony (dependency injection, decorators) that this scope does not justify; Express would leave typing, validation and logging to us.
- **Trade-offs / limitations:** Express has a larger ecosystem and more evaluators know it; Fastify's plugin model is one more concept to learn. If the team standard were NestJS, structure would differ.

### D-07a — Database engine: PostgreSQL via Docker Compose

- **Status:** Decided (2026-12-04)
- **Context:** the assessment requires multiple instances, simultaneous customers, restarts and work independent of API requests (I-01, I-03, I-04, I-05); stock updates must be atomic and several workers must not process the same task. The solution must run locally with as few manual steps as possible for the evaluator.
- **Options:** PostgreSQL in Docker Compose; PostgreSQL installed on the machine; embedded PostgreSQL through npm; SQLite.
- **Decision:** **PostgreSQL**, started with **Docker Compose** (a recent stable version pinned in `docker-compose.yml`). The connection comes from the `DATABASE_URL` environment variable, so anyone without Docker can point to any PostgreSQL. Docker is used **only for the database**; the API, worker and web app run on the host with Node (no Dockerfile for the app). The host port is configurable to avoid clashing with a local PostgreSQL.
- **Why:** PostgreSQL provides real transactions, row locking and `SKIP LOCKED`, which the atomic stock update and safe multi-instance task processing need, and it is what would run in production. Docker Compose gives the evaluator a single command to get the same database, with nothing to install or configure by hand. SQLite lacks row locking and multi-instance support; a locally installed PostgreSQL needs several manual steps; embedded PostgreSQL has the fewest steps but is an unusual dependency that may fail on some systems.
- **Trade-offs / limitations:** the evaluator needs Docker (or their own PostgreSQL via `DATABASE_URL`); the first run downloads the image; Docker uses disk and memory. Containerising the application itself is left to production readiness.

### D-07b — Data access and migrations: Prisma

- **Status:** Decided (2026-12-04)
- **Context:** the code must read and write PostgreSQL with checked types; the tables must be created reproducibly with one command; some rules depend on precise atomic statements (conditional stock decrement, conditional status transitions, no double processing).
- **Options:** Drizzle, Prisma, Kysely, plain `pg` with SQL.
- **Decision:** **Prisma** for the schema, the typed client, migrations and the seed. Atomic and conditional writes use `updateMany` with a condition and the affected-row count; the few statements Prisma cannot express (for example locking with `SKIP LOCKED`, if needed) use `$queryRaw`. Migrations are committed; one command (`db:setup`, see D-21) applies them and loads the seed. The Prisma version is pinned when the project is created: **7.10.1** (stable), with `@prisma/adapter-pg`, which Prisma 7 requires to talk to PostgreSQL; the database URL lives in `prisma.config.ts`. The CLI and the client must stay on the same version (an unpinned install pulled an 8.0 release candidate that broke `npm install`).
- **Why:** it is the most widely known option, so the evaluator can read the data model quickly; the schema file is a readable description of the data; it ships migrations and a seed convention; its conditional `updateMany` already covers the atomic stock and status updates. It is also the closest to the Django ORM that the author already knows, which speeds delivery.
- **Trade-offs / limitations:** heavier than Drizzle, with a client generation step; a few statements need raw SQL; the schema uses Prisma's own language instead of TypeScript.

### D-08 — Process topology: API and worker

- **Status:** Decided (2026-12-04)
- **Context:** §5 requires parts of the system with different responsibilities, operations independent of API requests (expiry, email, possibly refunds), several instances, and tolerance to restarts (I-01, I-02, I-03, I-05).
- **Options:** (a) a single process with in-process timers; (b) two processes from the same code, an API and a worker; (c) one worker per kind of task.
- **Decision:** (b). `apps/api` has two entry points: `server` (the Fastify HTTP API) and `worker` (all background work: payment expiry, email dispatch and, if asynchronous, refund processing). They share the PostgreSQL database and never call each other directly. Each can run in several instances. Locally one command starts the API, the worker and the web app together with separate, labelled logs (D-21).
- **Why:** it is the simplest split that meets §5. With a single process, expiry would depend on the API being up, every API instance would run the same timers and compete for the same work, and a restart would interrupt it. One worker per task adds processes without a current need.
- **Trade-offs / limitations:** one more process to run and explain; all background tasks scale together. A split by task type can be done later through configuration if the load justifies it.

### D-09 — Asynchronous mechanism: PostgreSQL tables, no queue library

- **Status:** Decided (2026-12-04)
- **Context:** work must continue independently of API requests and survive restarts (I-03, I-05): payment expiry after 10 minutes, confirmation emails with retries, and possibly refunds. The assessment lets queues, scheduled jobs and workers be implemented locally or simulated, and asks to identify them and their responsibilities (I-07, I-08).
- **Options:** (a) tables in PostgreSQL processed by the worker, without a library; (b) a PostgreSQL-based queue library such as `pg-boss`; (c) Redis with BullMQ; (d) an in-memory queue. (c) was rejected as over-engineering (an extra service), and (d) because everything is lost on restart.
- **Decision:** (a).
  - **Scheduled job:** the worker runs named jobs on their own interval, for example `expireUnpaidOrders` (finds pending orders past their deadline and expires each with a conditional update, so only one instance succeeds) and `dispatchPendingEmails`.
  - **Queue:** an outbox table. The message ("send the confirmation of order X") is written in the same transaction that confirms the payment; each row carries its status, attempts and next attempt time. Workers claim rows with `FOR UPDATE SKIP LOCKED`, retry with growing delays, and rows left locked by a crashed worker become claimable again after a timeout.
  - **Background worker:** the `worker` process from D-08.
  - Refund processing (D-13) reuses the same mechanism if it is asynchronous.
- **Why:** no new infrastructure or dependency, which keeps the evaluator's setup to a minimum; restart-safe and safe with several instances; the outbox guarantees a notification exists exactly when the payment is confirmed, without delaying it. It makes the pattern explicit and easy to explain, and the components named in the assessment (scheduled job, queue, worker) are all present.
- **Trade-offs / limitations:** we write the polling loop and the retry delays ourselves instead of using a tested library; polling adds a small delay and database load; throughput is limited compared to a broker. In production the outbox stays the source of truth and a relay publishes to a managed queue (for example SQS) with a dead-letter queue, a managed scheduler replaces the interval, and the worker becomes a separately scaled service.

### D-16 — API conventions

- **Status:** Decided (2026-12-04)
- **Context:** the API must be consistent and simple to consume; identity is the email standing in for the authenticated customer (A-01); money is in minor units (A-22); order creation must tolerate repeated requests (A-02).
- **Options considered:** query parameter or body for the email versus a header; one error format versus ad-hoc errors; idempotency keys on every write versus only where state rules do not already prevent repetition; generated interactive API docs.
- **Decision:** the endpoints themselves are designed in each sprint with their feature; these conventions apply to all of them.
  1. REST with JSON; ids are UUIDs; timestamps are ISO 8601 in UTC.
  2. The customer is identified by the `X-Customer-Email` header. One server hook turns it into `request.customer`; in production only that hook would be replaced by a session or token.
  3. Money is always integers in minor units, with names ending in `Minor` (like the provided `gbpMinor`) and the currency code alongside.
  4. Errors share one format, `{ error: { code, message, details } }`, with a stable `code` (for example `COUPON_EXPIRED`) so the frontend chooses the text. Status codes: 400 invalid input (zod), 404 not found, 409 conflict with the current state (insufficient stock, order not payable, already refunded), 422 business rule rejected (no customer for the email, ineligible coupon, product without a price in the currency).
  5. Order creation requires an `Idempotency-Key` header and a repeated request returns the same order; payment and refund need no key because conditional state transitions already prevent repetition.
  6. An order response includes `availableActions` for its current state.
  7. No generated interactive API documentation (OpenAPI/Swagger); the README lists the endpoints briefly.
- **Why:** one place for identity makes the missing authentication explicit and replaceable; one error shape and stable codes keep the frontend simple and decouple text from logic; idempotency is applied only where repetition is a real risk.
- **Trade-offs / limitations:** without interactive docs the evaluator reads the README to explore the API; the email header is trivially forgeable (A-01 limitation).

### D-17 — Frontend stack and responsive approach

- **Status:** Decided (2026-12-04)
- **Context:** the frontend must be React; the assessment prioritises functionality, usability and a consistent experience across devices and screen sizes, not visual design (G-04); the deadline is short.
- **Options for styling:** plain CSS written by us (mobile-first); Tailwind CSS; a component library such as Mantine.
- **Decision:**
  1. **Vite + React + TypeScript** (strict).
  2. **React Router** for the pages: catalogue, cart, identification and review, order page, "My orders".
  3. **TanStack Query** for server data (loading and error states, refetching, cache); it also supports refreshing the order status (D-18).
  4. The cart is React state persisted in `localStorage` (A-02); no state-management library.
  5. The Vite dev proxy forwards `/api` to the API, so no CORS setup is needed locally.
  6. **Tailwind CSS**, mobile-first, for styling and responsiveness.
- **Why:** this is the standard lightweight React setup. Tailwind is widely known, so the evaluator can read it easily, and it gives a ready scale of spacing, typography and colours plus responsive prefixes, which delivers consistency across screen sizes quickly and makes the responsive behaviour visible in the markup. TanStack Query removes a lot of repeated loading/error code. A component library would add weight and concepts that the scope does not need.
- **Trade-offs / limitations:** Tailwind makes the markup more verbose and requires knowing its classes; repeated class lists are extracted into components when they appear. Items 1–5 were explicitly confirmed on 2026-12-04.

### D-19 — Test strategy

- **Status:** Decided (2026-12-04); finalised S6 (2026-12-06).
- **Context:** §8.5 evaluates the choice of scenarios and the approach, not coverage. The riskiest behaviours are money, stock concurrency, payment versus expiry, background processing and email failures.
- **Options:** a single level (for example only API tests); the usual pyramid with a real database; mocking the database; add Playwright/Cypress browser E2E vs keep a manual §7 checklist.
- **Decision:**
  1. **Vitest** for the API, worker jobs and frontend, with these levels:
     - **Unit** (no database): pure rules (pricing, discount, VAT, rounding, coupon eligibility, state transitions); developed Red/Green (D-02).
     - **Integration with real PostgreSQL:** order creation in a transaction, atomic stock with simultaneous purchases, payment racing with expiry, two workers not double-applying side effects. Uses Compose PostgreSQL with a dedicated test database.
     - **API:** contracts, validation, error format and identity via Fastify `inject()` (no HTTP network).
     - **Worker jobs:** called directly with a controllable clock and a fake email provider that can fail.
     - **Frontend:** a few React Testing Library tests of critical UX (e.g. currency-change alert, unavailable items).
  2. Injectable **`now()`** for expiry tests; only the email provider is faked — not the database or our domain functions.
  3. **No browser E2E suite** (Playwright/Cypress). §7 is verified with automated tests where they fit plus a **manual browser checklist** recorded against `requirements.md`.
  4. Priority scenarios: (1) money; (2) coupons; (3) stock concurrency / out-of-stock selling; (4) pay vs expiry race; (5) expiry side effects once under concurrency; (6) email failure vs payment + retry without duplicates; (7) refund once for paid only; (8) validations (unknown email, missing price, etc.). S6 fills any gaps still weak on (3)–(5).
  5. **README “Testing”** states the approach and what is explicitly **not** tested: visual polish, formal accessibility, load.
- **Why:** scenario choice over coverage; E2E would burn S6/S7 time without covering money/concurrency better than PG integration tests; a short README section is what the evaluator reads.
- **Trade-offs / limitations:** integration tests need Docker PostgreSQL; slower than pure unit tests; no automated full-browser path (manual checklist instead).

### D-20 — Tooling and CI

- **Status:** Decided (2026-12-04)
- **Context:** the assessment does not ask for CI or linting, but values a reliable and maintainable solution (G-07); the effort must stay small (I-09), and CI is second in the cut list.
- **Options:** ESLint with Prettier; Biome (one tool); no lint; CI or no CI; git hooks.
- **Decision:**
  1. TypeScript in `strict` mode in the API and the frontend.
  2. **ESLint** (with `typescript-eslint` and the React hooks rules) and **Prettier**.
  3. A minimal **GitHub Actions** workflow on push and Pull Request: type check, lint and tests, with PostgreSQL as a service. Created at the end of S1, once the basic project runs; first thing to cut if time is short.
  4. No git hooks.
  5. Commit messages follow `feat:`, `test:`, `fix:` (D-02).
- **Why:** strict types catch errors for free; ESLint with Prettier is the most widely known pair, so the evaluator reads the setup immediately and style is never discussed; a small CI shows the tests pass in a clean environment. Hooks would be one more tool without a real need.
- **Trade-offs / limitations:** two tools and their config files instead of Biome's one; CI needs a few minutes to set up and debug.

### D-21 — Local run experience and seed

- **Status:** Decided (2026-12-04)
- **Context:** the application must run locally (G-01) and the setup instructions must be clear (DL-02); the evaluator's manual steps must be minimal.
- **Options:** a longer explicit sequence (copy `.env`, start the database, migrate, seed, start each process); a single command that does everything including Docker; three commands with automatic migrations and seed.
- **Decision:** from a clean clone, three commands: `docker compose up -d`, `npm install`, `npm run dev`.
  1. `npm run dev` applies the migrations and loads the seed before starting the web app, API and worker with labelled logs. The seed inserts only if the database is empty, so it never resets stock or erases orders on restart.
  2. No `.env` is required: defaults match the Docker Compose database; `.env.example` documents what can be changed.
  3. Ports: web 5173 (Vite default), API 3001, PostgreSQL on host port 5433 to avoid clashing with a local PostgreSQL on 5432.
  4. Node 22 LTS, pinned in `.nvmrc` and `engines`.
  5. `npm run db:reset` drops the database, recreates the tables and reloads the seed, to repeat a demonstration from a clean state.
  6. Demonstration settings: `ORDER_EXPIRY_MINUTES` (default 10) lets the evaluator watch an expiry in about a minute; the simulated email failure will be configurable too (S4).
  7. `npm test` runs all tests, with the Compose database running.
  8. The README opens with the three commands and a short list of scenarios to try.
- **Why:** the fewest manual steps; each hidden step is safe to repeat (migrations and seed are idempotent), and nothing needs configuring for the default case.
- **Trade-offs / limitations:** `npm run dev` does more than its name suggests (migrations and seed), documented in the README; Docker is still required for the database unless `DATABASE_URL` points to another PostgreSQL.

### D-23 — Target production architecture and diagram format

- **Status:** Decided (2026-12-04); finalised S7 (2026-12-07).
- **Context:** §5 and §8.3 ask for a high-level diagram of the production architecture (components, infrastructure, responsibilities, data flows) and for an explanation of what is implemented, simulated or still to be introduced.
- **Options for format:** Mermaid in a Markdown file; a drawing made in draw.io or Excalidraw and exported as an image.
- **Decision:**
  1. Keep **Mermaid** in [architecture.md](architecture.md) as the single architecture page for delivery (with D-01).
  2. Keep the production topology: SPA → CDN, LB → API (N), Worker (N), PostgreSQL, outbox → managed queue + DLQ, scheduler, payment provider, email provider, auth service, observability.
  3. Status colours: **implemented** SPA, API, worker, PostgreSQL (Docker), outbox, structured logs / health / request id (D-22); **simulated** queue, scheduler, payment, email, auth (`X-Customer-Email`); **to introduce** CDN, LB, managed DB, metrics/alerts/APM.
  4. Align the prose table with the code: **refund is synchronous on the API** (D-13), not a worker job; observability row = logs (+ correlation) implemented, metrics/alerts to introduce.
  5. Short domain / state-machine section stays; **Production readiness** is a section in the same file (filled under D-24).
- **Why:** Mermaid versions cleanly on GitHub; S1 draft already matched the assessment; S7 only corrects drift and reserves space for readiness.
- **Trade-offs / limitations:** limited layout control; diagram stays high level (no classes or tables).

### D-25 — How AI usage is recorded and reviewed

- **Status:** Decided (2026-12-04); confirmed for delivery S7 (2026-12-07).
- **Context:** §4 and §8.7 ask for a brief description of how AI supported the work, representative examples, coverage of five areas (requirements and planning, research, implementation, review and validation, finding and fixing issues), no sensitive data, and no need for the full history. The evaluation is about how AI is used while keeping ownership.
- **Options:** a full transcript; no log until the end; a running curated log; rewrite the log format at delivery.
- **Decision:** keep the running curated log in `docs/ai-usage.md` (entries #1–14 cover the five areas). At delivery the README gets **one or two sentences plus a link** to that file (D-01). No format change. Add a S7 entry only if something notable appears during the doc pass. Before send, skim once for sensitive data (seed emails in examples are fictional demo addresses only).
  1. Each entry has a type: **correction**, **question/research**, **decision** or **generation**, plus the stage, what happened and what was verified or changed.
  2. Corrections **and the questions I ask to understand and research a topic** are highlighted, not only the output the AI produced.
  3. At the end of each sprint the assistant proposes one or two notable interactions and I approve them.
  4. Validation of AI output: business rules test-first (Red/Green), every diff read, the AI also used as reviewer, and each relevant correction logged.
- **Why:** ownership shows in questions and corrections; the existing log already demonstrates that without a last-minute rewrite.
- **Trade-offs / limitations:** curated, not complete; depends on end-of-sprint discipline.

### A-22 — Language, money storage and formatting

- **Status:** Decided (2026-12-04)
- **Context:** the assessment and its evaluators are in English, the customers are in the UK and Ireland, and prices are given in minor units (B-08).
- **Options:** UI and emails in English; in Portuguese; internationalised (several languages).
- **Decision:**
  1. UI and emails in **English**; no translation or i18n layer.
  2. Amounts are displayed with `Intl.NumberFormat` using the order currency (£ for GBP, € for EUR), with locale `en-GB` for GBP and `en-IE` for EUR.
  3. Money is always stored and computed as **integers in minor units** (pence/cents); formatting happens only in the UI and in emails. How fractions are rounded is decided with the VAT rules (A-08, D-15).
  4. Dates are stored in UTC and displayed in the browser's time zone using the `en-GB` format.
- **Why:** English matches the assessment and its audience; `Intl` formats currencies correctly without extra code; integers avoid floating-point errors (for example `0.1 + 0.2 = 0.30000000000000004`) so totals always add up, and the provided data already uses minor units; UTC storage avoids time-zone bugs, which matter for the 10-minute expiry.
- **Trade-offs / limitations:** no support for other languages or locales; a customer's browser time zone may differ from their delivery country.

### A-19 — What the Orders module may write in existing data

- **Status:** Decided (2026-12-04)
- **Context:** customers and products belong to another developer's module (§6), and structures may be extended where appropriate (G-05), yet Orders must change stock (`Product.inStock`) and the customer counters (`completedOrdersCount`, `abandonedOrdersCount`) as orders are created, paid, expired or refunded.
- **Options:** (1) Orders writes only stock and the two counters, in the same transaction as the order change; everything else new lives in Orders-owned tables; (2) Orders never writes, keeps reservations in its own table and computes available stock as `inStock − active reservations`.
- **Decision:** (1). The existing Customer and Product structures are not altered. Orders owns the new tables (orders, order items, payments, refunds, pending emails and, if needed, coupon usage) and may update only `inStock` and the two counters of the existing data. The rules for when these change are decided in A-06 and A-13.
- **Why:** it keeps stock changes atomic with the order change (important under concurrency), avoids a more complex availability query, and (2) would still need someone to decrement `inStock` once an order is paid.
- **Trade-offs / limitations:** Orders is coupled to two columns of another module's tables. In production those writes would go through the owning module's API or events (listed in production readiness).

### A-20 — Initial data: own seed

- **Status:** Decided (2026-12-04)
- **Context:** §6 says customers and products "are provided as initial data, which you can use to seed your database", but no data came with the assessment. The recruiter was asked and replied "no make assumption", read as "no, make assumptions".
- **Options:** wait for official data; create our own seed.
- **Decision:** create our own seed data following the provided structures (§6.1, §6.2), loaded by a single command and reused by tests. It deliberately includes edge cases: GB/GBP and IE/EUR customers; valid, expired, category and general (`null`) coupons; customers with non-zero order counters; products of each category including `null`; products with only `gbpMinor` or only `eurMinor`; out-of-stock products with and without `allowSellingWhenOutOfStock`; a low-stock product for concurrency tests.
- **Why:** the recruiter confirmed there is no official data, and the edge cases are what make the business rules testable.
- **Trade-offs / limitations:** the data is fictional and may differ from the real catalogue; only the structures are guaranteed to match.

### A-05 — Product without a price in a currency

- **Status:** Decided (2026-12-03)
- **Context:** `PriceList.gbpMinor` and `eurMinor` are both optional (B-08), so a product may have no price in one currency; the assessment says nothing about what to do. Such a product cannot be sold in that currency.
- **Options:** show it disabled with a notice; hide it.
- **Decision:** in the catalogue, a product with no price in the selected currency is shown **disabled** with the notice "not available in <currency>". It cannot be added to the cart. Independently of the UI, the server rejects any order containing a product without a price in the customer's `orderCurrency`.
- **Why:** the visitor sees that the product exists and why it cannot be bought, instead of a catalogue that changes unexplained when the currency is switched; the server rule keeps correctness independent of the UI.
- **Trade-offs / limitations:** one more visual state than hiding. How the cart reacts when the customer's currency (known only after the email) lacks a price for an item is settled with the checkout flow (A-02 flow review).

### A-02 — Browsing before the customer is known: currency-change alert

- **Status:** Decided (2026-12-03)
- **Context:** prices depend on the customer's `orderCurrency`, but the email is only required to create the order (O-01, O-02). Forcing an email before the catalogue could discourage purchases.
- **Options:** (a) require the email before showing the catalogue; (b) browse anonymously with an indicative currency and reconcile when the email is given; (c) catalogue without prices until review.
- **Decision:** (b).
  - The catalogue shows prices in a currency chosen by the visitor (selector). That currency is only indicative.
  - The email is asked when the visitor goes to the cart/checkout, and is validated against existing customers at that point (unknown email → cannot continue, O-03).
  - If the customer's `orderCurrency` differs from the currency shown when the products were chosen, the cart is re-priced in the customer's currency and an alert explains the change; the customer must see the new totals before confirming.
  - Items without a price in the customer's currency are flagged and must be removed (see A-05).
  - The server is authoritative: the order is always priced with the customer's `orderCurrency`; the currency the client displayed is never trusted.
- **Checkout flow** (all seven steps decided 2026-12-04; items marked _pending_ are validated in the sprint that builds them):
  1. Catalogue with currency selector (default EUR). A product without a price in the selected currency is shown disabled ("not available in EUR"), not hidden.
  2. Add products and quantities to the cart. The cart lives in the browser only (`localStorage`); there is no server-side cart and no stock reservation.
  3. Cart screen: change quantities, remove items, see the estimated subtotal excluding VAT, computed by a preview endpoint that reuses the backend pricing code. Button "Checkout".
  4. Identification (**decided 2026-12-04**): the email is requested when the customer clicks "Checkout" (skipped if already identified in the browser, with a "not you?" link to change it); it is compared case-insensitively and trimmed. An unknown email shows "no customer found for this email" and stops the flow (O-03). Same currency: nothing changes. Different currency: the cart is recalculated in the customer's `orderCurrency`, an alert explains it, and the currency selector is locked to the customer's currency. Items with no price in that currency are marked "not available in <currency>" in the alert and in the cart, and **the customer cannot continue until removing them** (not removed automatically, so the customer stays in control of what is bought).
  5. Review (**decided 2026-12-04**): items, quantities, line prices, discount, VAT (rate and amount), total payable, currency and delivery country (O-07). All figures come from a preview endpoint that uses the same pricing code as order creation, so the frontend repeats no pricing rule. A field to type the coupon code recalculates the review; the coupon rules are _pending (A-07)_.
  6. "Create order" (**decided 2026-12-04**): the client sends only the email, the products with quantities, the coupon code and an idempotency key, never amounts. The server recomputes everything and revalidates email, products, quantities, stock, coupon and prices. The button is disabled after the click and the idempotency key makes a repeated request return the same order. If validation fails (for example stock ran out) the customer sees a clear message and returns to the cart or review. On success the server stores the prices, VAT and discount in the order (snapshot) under a non-sequential id (UUID), and the customer is taken to the order page. The client does **not** send the total it saw, so a price changing between review and creation is not detected: a known, accepted limitation (the interval is seconds and product management is out of scope).
  7. Order page and "My orders" (**decided 2026-12-04**). The order page opens right after creation and is reachable by id. It shows the order status and the payment status separately; the items and amounts stored in the order (quantities, discount, VAT, total); while the payment is pending, a countdown to the 10-minute expiry and the buttons "simulate successful payment" and "simulate failed payment"; once paid, "request refund". The available actions are returned by the API for the order's current state, so the rules stay in the server and the UI only renders what it receives. "My orders" lists the identified customer's orders (date, total, order status, payment status), each linking to its order page; if the browser has no identified customer it first asks for the email, using the checkout identification step. Pagination and filters: S5 (A-17). _Pending: state names (A-10, S2); confirm in S3 that the 10 minutes start at order creation, not at the cart (A-12); behaviour after a failed payment (A-11); how the page refreshes the status (D-18)._
  - The server revalidates everything when the order is created (email, stock, coupon, prices); the email lookup in step 4 is only for UX. Order ids are non-sequential (UUID), since there is no login.
  - The cart shows only an estimated subtotal excluding VAT because VAT depends on the delivery country and coupons belong to the customer, both unknown before step 4. **Confirmed 2026-12-06 (O-07):** cart = items, quantities and estimated subtotal excluding VAT only; review (after email) = discount, VAT (rate and amount) and total payable from the preview endpoint. A-04, A-08 and D-15 supply the rates and the calculation.
  - Orders list scope: the orders of the identified customer (A-01); pagination and filters in S5 (A-17).
- **Why:** it keeps browsing frictionless, still guarantees a correct and transparent final price, and the alert makes the change explicit instead of surprising.
- **Trade-offs / limitations:**
  - More UI states than option (a): currency selector, re-pricing, alert.
  - Validating an email before an order exposes whether it exists (user enumeration). This follows from the assessment's model: authentication is explicitly out of scope (B-04) and the customer is identified only by the email typed at order time (O-02, O-03). The lookup returns just currency and country, not customer data. Listed as a known limitation; with real authentication this endpoint would not exist (the customer and currency would come from the session) and the currency-change alert would only apply to anonymous browsing.
  - Selector default currency: **EUR** (decided 2026-12-03; reason to be confirmed by the author).
  - Open follow-up: what the catalogue shows for products priced in only one currency (A-05).

### A-09 — Quantities, duplicate products and order size

- **Status:** Decided (2026-12-05)
- **Context:** orders contain "one or more products in different quantities" (O-01) but the assessment sets no limits; the server must say what it accepts.
- **Options:** quantity as any number, or a whole number from 1 up to a maximum; duplicate products rejected or merged; unlimited or capped number of lines.
- **Decision:**
  1. A quantity is a **whole number from 1 to 99** per product.
  2. If the same product appears more than once in a request, the server **adds the quantities** (and applies the 99 limit to the sum); stock and price are checked on the merged line.
  3. An order has **at most 50 lines** (distinct products).
  4. The limits are constants checked by the server (the authority); the web app uses the same values to guide the customer. Violations are `400` validation errors (D-16).
- **Why:** products are physical units, so zero, negative or fractional quantities make no sense (a negative quantity could even turn into credit); a maximum guards against typing mistakes (9999) and against one order draining the whole stock; merging duplicates gives the result the customer wants without an error that means nothing to someone calling the API directly (the web cart already groups by product); the line cap keeps the pricing work and the confirmation email bounded.
- **Trade-offs / limitations:** 99 and 50 are assumptions, not part of the assessment, and are easy to change (one constant each). There is no limit per customer or per day: that is rate limiting, listed under production readiness.

### A-07 — Coupon eligibility rules

- **Status:** Decided (2026-12-05)
- **Context:** customers "should be able to apply an eligible discount coupon" (O-04). The structure (§6.1) gives `code`, `expired`, `discountPercentage` and `category` (`furniture` / `electronics` / `null`), but not what "eligible" means, whether a coupon can be reused, or what happens with an invalid code. The review screen asks the customer to type a code (A-02 step 5).
- **Options:** coupons belonging to any customer or only to the one placing the order; expired coupons accepted or rejected; category matching vs. a flat discount; one or several coupons per order; reusable vs. single-use; case-sensitive vs. case-insensitive codes; on an invalid code, create the order without the discount or reject the request.
- **Decision:**
  1. The coupon must **belong to the customer** identified by the email (coupons live on that customer's `discountCoupons`).
  2. An **expired** coupon is rejected.
  3. **Category:** a coupon with a category only applies when at least one cart item has that category; `category: null` applies to every item. How much is discounted is A-08.
  4. **One coupon per order.**
  5. **Single use:** once the order is created with that coupon, it cannot be used again. The structure has no "used" field; Orders adds a `usedAt` timestamp on `DiscountCoupon` (nullable). `expired` stays for calendar expiry; `usedAt` means it was consumed. Refunds do **not** restore the coupon (A-16 stays free to refine this).
  6. Codes are compared **case-insensitively** (stored and matched in upper case after trim).
  7. An invalid or ineligible code **rejects** the preview and the order creation with a clear error (`COUPON_NOT_FOUND`, `COUPON_EXPIRED`, `COUPON_ALREADY_USED`, `COUPON_CATEGORY_MISMATCH`, …). The order is not created without the discount. On the review screen the error is shown and **the totals stay unchanged until the code is valid or the field is cleared**.
- **Why:** the rules follow the provided structure and the singular "a coupon" in the assessment; typing a code is intentional, so silently dropping it would surprise the customer with a full-price order; `usedAt` keeps "expired" and "already used" distinct and readable in the schema; the same rule for preview and creation keeps the amounts the customer saw trustworthy.
- **Trade-offs / limitations:** no global coupons shared across customers; single-use is an assumption (the PDF is silent); there is no usage history beyond `usedAt`. The discount × VAT order and rounding are decided in A-08.

### A-08 — Discount base, order with VAT, and rounding

- **Status:** Decided (2026-12-05)
- **Context:** the customer reviews discounts, taxes and the total payable (O-07). Prices are stored in minor units excluding VAT (B-08, A-22). Coupon eligibility is A-07; the country rates themselves are A-04. The assessment does not say which items the discount hits, whether VAT is taken before or after the discount, or how fractional cents are handled.
- **Options:** discount on category items only vs. on the whole order once any item matches; discount before VAT vs. VAT before discount; round per line vs. only on the order total; half-up vs. other rounding conventions.
- **Decision:**
  1. **Discount base:** the percentage applies only to lines whose product category matches the coupon; a `null` category coupon applies to every line. Other lines get zero discount.
  2. **Order:** for each line, `lineNet = priceMinor × quantity` (still excluding VAT). Then discount on that net, then VAT on the amount after discount.
  3. **Rounding:** after every percentage (discount and VAT), round **per line** to the nearest integer minor unit; halves round **away from zero** (half up for positive amounts). Order totals are the sums of the per-line figures: sum of `lineNet`, sum of discounts, sum of VAT, and `totalPayable = sum(lineAfterDiscount) + sum(lineVat)`.
  4. The same pure functions compute the preview and the order creation (D-15 will pin the code shape).
- **Why:**
  - Category-only discount matches a sofa coupon not cutting headphone prices (A-07).
  - Discount before VAT matches usual UK/IE retail practice and the fact that catalogue prices already exclude VAT: tax is due on what the customer pays for the goods.
  - **Why round at all:** percentages (`× rate / 100`) often produce a fraction of a penny/cent. Floating-point (`0.1 + 0.2`) can store that fraction inexactly, so the UI, the email and the database disagree by one cent. Rounding back to an integer minor unit after each percentage keeps every stored and displayed amount exact and makes line sums match the order total.
  - Per-line rounding (instead of only at the end) keeps each line's discount and VAT explainable on the order detail and in the confirmation email.
- **Trade-offs / limitations:** half-up is an assumption (real ledgers sometimes use other modes); no "VAT-inclusive" prices (out of the provided model); no shipping discount (no shipping in this module). Rates and their source remain A-04.

### A-10 — Order and payment status machines

- **Status:** Decided (2026-12-06)
- **Context:** the UI must show current order and payment statuses and available actions (M-03, M-04). Payment has an `expired` status after 10 minutes (P-02). Success/failure of payment are simulated (P-01); a full refund applies to a paid order (F-01). The order page already treats order status and payment status as separate (A-02).
- **Options:** a single combined status vs. two fields; failed payment ends the order vs. allows retry until expiry; refund only changes payment vs. also cancels the order.
- **Decision:** two independent fields, English single-word values.
  - **`paymentStatus`:** `pending` → (`failed` ↔ retry) → `paid` → `refunded`; or `pending`/`failed` → `expired`. `failed` is not terminal: the customer may try again until expiry (aligns with A-06: failed payment does not release stock).
  - **`orderStatus`:** `open` while payment is `pending` or `failed`; `completed` when payment becomes `paid`; `cancelled` when payment becomes `expired` or `refunded`.
  - **Transitions:** create → `open` + `pending`; pay success → `paid` + `completed`; pay failure → `failed` (order stays `open`); expire (only from `pending`/`failed`, conditional update D-14) → `expired` + `cancelled`; refund (only from `paid`) → `refunded` + `cancelled`.
  - **`availableActions`:** while `open` and `pending`/`failed`: `pay_success`, `pay_failure`; while `completed` and `paid`: `request_refund`; otherwise none.
- **Why:** two fields match the assessment's separate wording for order and payment; naming `expired` as required; retry-after-failure avoids trapping the customer for a mistyped simulation within the 10 minutes; cancelling the order on expiry or refund keeps a simple shop-facing lifecycle without shipping states.
- **Trade-offs / limitations:** no `shipped`/`delivered` (out of scope). Counter rules (`completedOrdersCount` / `abandonedOrdersCount`) use these transitions in A-13 (S3). A-11 may still detail payment attempt history; it does not reopen “retry until expiry”.

### D-14 — Concurrency: conditional stock updates, transactions, idempotent create

- **Status:** Decided (2026-12-06)
- **Context:** several customers and API instances may act at once (I-01, I-04). A-06 reserves stock on order creation. Two clients can request the last unit in the same moment; a double click can send two create requests. Status races (payment vs expiry) in S3 need the same pattern.
- **Options:** read-then-write in application code vs. a conditional SQL/`updateMany`; separate writes vs. one transaction; UI-only debounce vs. `Idempotency-Key` (D-16); raw SQL vs. Prisma `updateMany` with affected-row count.
- **Decision:**
  1. Stock changes use a **conditional `updateMany`**: decrement only when `inStock >= quantity` if `allowSellingWhenOutOfStock` is false; if the flag is true, decrement without that guard (A-06). If the affected count is `0`, respond `409` / `INSUFFICIENT_STOCK` (lost race or genuinely insufficient).
  2. Order creation (order row, lines, stock decrements, coupon `usedAt`) runs in **one database transaction**; any failure rolls everything back.
  3. Create requires an **`Idempotency-Key`** (D-16): the same key from the same customer returns the same order instead of creating a second one. The UI also disables the button after click.
  4. The same “update only if current state allows” pattern is the standard for later **status transitions** (payment vs expiry in S3).
- **Why:** a WHERE condition is a simple compare-and-swap in PostgreSQL and avoids both clients reading `1` and writing `0`; one transaction prevents half-created orders; idempotency handles double submit without inventing a new mechanism; Prisma’s conditional `updateMany` is enough (D-07b), so no extra locking API for S2.
- **Trade-offs / limitations:** no cart-level soft reservation (contention only at create, accepted in A-02/A-06). Very high write contention on one product still serialises on that row; fine for this catalogue.

### A-06 — When stock is reserved and released; selling out of stock

- **Status:** Decided (2026-12-06)
- **Context:** products expose `inStock` and `allowSellingWhenOutOfStock` (§6.2). Orders may update `inStock` (A-19). The cart does not reserve stock (A-02). The assessment does not say when stock decreases or what the flag allows. Payment can stay pending for up to 10 minutes (P-02).
- **Options:** reserve on order creation vs. only on successful payment; release on expiry / failed payment / refund; when the flag is false, reject insufficient stock; when the flag is true, allow the sale and either drive `inStock` negative or leave it at 0.
- **Decision:**
  1. **Reserve on order creation:** in the same transaction as creating the order, `inStock -= quantity` for each line (atomic conditional update; D-14).
  2. **Release** by adding the quantity back: on **payment expiry** and on a **full refund**. A **failed payment attempt does not release** stock while the order can still be paid within the 10 minutes (A-11 may refine “failed payment ends the order”; if it does, release then too).
  3. **`allowSellingWhenOutOfStock = false`:** creation is rejected with `409` / `INSUFFICIENT_STOCK` when `inStock < quantity`.
  4. **`allowSellingWhenOutOfStock = true`:** creation is allowed even when stock is zero or too low; **`inStock` may become negative** (same decrement). That records backorder quantity without a separate table.
  5. **Preview / review** only checks availability; it never changes `inStock`. Reservation happens only at creation.
- **Why:** reserving at creation prevents two customers from paying for the last unit during the payment window; releasing on expiry and refund keeps stock aligned with orders that did not stick or were undone; the flag name implies selling without stock is sometimes allowed, and a negative `inStock` is the simplest way to show how many units are owed; preview must not lock stock for browsers that never confirm.
- **Trade-offs / limitations:** between cart and create, another customer may take the item (create fails with a clear message, A-02). Negative stock is a simplification (no backorder status or restock date). Failed-payment release depends on A-11.

### A-04 — Standard VAT rates for GB and IE

- **Status:** Decided (2026-12-05)
- **Context:** all products use the standard VAT rate of the order's delivery country (O-06). The country comes from the customer record (A-03). The assessment does not state the percentages; they must be researched and cited.
- **Options:** invent rates; use commonly quoted figures without a source; use the current official government rates with a dated citation.
- **Decision:**
  - **United Kingdom (GB): 20%** — [GOV.UK, VAT rates](https://www.gov.uk/vat-rates) (“The standard VAT rate is 20%”). Consulted 2026-12-05.
  - **Ireland (IE): 23%** — [Revenue, Current VAT rates](https://www.revenue.ie/en/vat/vat-rates/search-vat-rates/current-vat-rates.aspx) (standard rate 23%, effective 1 January 2026 and earlier years at 23% except a temporary 21% period). Explanation: [Standard rate of VAT](https://www.revenue.ie/en/vat/vat-rates/what-are-vat-rates/standard-rate-vat.aspx). Consulted 2026-12-05.
  - The rates live in the typed constant from D-15 (`{ GB: 20, IE: 23 }`). Reduced, zero and exempt rates are out of scope (O-06: standard rate only).
- **Why:** the assessment asks for the standard rate of the delivery country and for documented assumptions; official government pages are the appropriate source; furniture and electronics in our catalogue fall under the standard rate on those pages.
- **Trade-offs / limitations:** rates can change; the citation date is recorded and old orders keep the rate snapshotted on the order (A-18). No product-level rate overrides.

### D-15 — Money and VAT in code: pure functions, integers, no money library

- **Status:** Decided (2026-12-05)
- **Context:** A-08 defines the pricing rules; preview and order creation must share them (A-02, A-18); business rules for money are developed Red/Green (D-02, D-19). The code needs a place for those rules without floating-point surprises.
- **Options:** pricing logic inside routes or Prisma vs. a pure module; a money library (dinero.js, big.js, …) vs. plain integers; `number` vs. `BigInt`; VAT rates as code constants vs. a database table.
- **Decision:**
  1. All pricing lives in **pure functions** (for example `pricing.ts`): plain inputs in, result out; no database, HTTP or clock.
  2. **No money library.** Integer minor units plus A-08's rounding are enough.
  3. Amounts are JavaScript **`number` integers** (arithmetic stays in integers; `Math.round` only at the A-08 rounding step).
  4. VAT rates sit in a **typed constant** keyed by country (for example `{ GB: 20, IE: 23 }`); A-04 fills the final percentages and the source citation.
  5. Those pure functions are the **Red/Green** surface for the S2 money scenarios; HTTP tests only check that the routes call them and persist the snapshot.
- **Why:** one module keeps preview, creation and tests identical; a library would add dependency and hide a short rule the evaluator should read; catalogue totals fit safely in `number`; two countries changing rarely do not justify a rates table.
- **Trade-offs / limitations:** `number` is exact only up to 2⁵³ − 1 (irrelevant for this catalogue); changing a rate later is a code change (old orders keep their snapshot). A-04 still confirms the percentages and the official source.

### A-12 — Payment expiry: clock start, effects, late payment

- **Status:** Decided (2026-12-06)
- **Context:** unpaid orders become `expired` after 10 minutes (P-02, P-03). The assessment does not say whether the clock starts at cart or at order creation, nor what happens to stock and the coupon. Stock release on expiry was already chosen in A-06; statuses in A-10.
- **Options:** start the clock at cart vs. at order creation; restore vs. keep the coupon on expiry; trust only the worker vs. also reject payment after `expiresAt` in the API.
- **Decision:**
  1. The **10 minutes start at order creation** (not at the cart). `Order.expiresAt` is set then (`createdAt` + `ORDER_EXPIRY_MINUTES`, default 10; D-21).
  2. On expiry (conditional transition, D-10/D-14): `paymentStatus = expired`, `orderStatus = cancelled` (A-10); **stock is released** (A-06); the coupon’s **`usedAt` is cleared** so the customer can use it again (purchase never completed).
  3. **Payment after `expiresAt` is rejected** by the API even if the worker has not run yet (`now >= expiresAt` → conflict / not payable). The worker remains the path that releases stock and restores the coupon.
  4. Acceptable worker delay: on the order of the scan interval (a few seconds to ~15 s locally); documented, not zero.
- **Why:** matches §7.2 wording (deadline after the order exists); releasing stock and restoring the coupon treat an unpaid expiry as an abandoned checkout, not a completed purchase; rejecting late payment at the API closes the race with a slow worker.
- **Trade-offs / limitations:** a customer could create and let expire to hold stock briefly and still reuse the coupon — accepted at this catalogue size. Refund behaviour for coupons stays A-16 (paid then undone; likely keep `usedAt`). Job interval and locking details are D-10.

### A-11 — Failed payment: retry, history, limits

- **Status:** Decided (2026-12-06)
- **Context:** payment success and failure are simulated (P-01). A-10 already made `failed` non-terminal (retry until expiry) and A-06 keeps stock reserved while the order can still be paid. Open points were attempt history and a hard attempt cap.
- **Options:** (A) only the current `paymentStatus`, window limited by `expiresAt`; (B) a persisted attempt history table; (C) max N failures then cancel.
- **Decision:** **(A).** A failed simulation sets `paymentStatus = failed` (order stays `open`); the customer may try again until `expiresAt`. No attempt history table and no max-attempt rule beyond the 10-minute window.
- **Why:** the assessment asks to simulate success/failure, not an audit log of tries; A-10 already covers retry; extra schema or invented limits would be over-engineering.
- **Trade-offs / limitations:** the UI cannot show “attempt 2 of 3”; only the latest status. Sufficient for local simulation.

### A-13 — `completedOrdersCount` and `abandonedOrdersCount`

- **Status:** Decided (2026-12-06)
- **Context:** the customer structure includes both counters (§6.1); Orders may update them (A-19). The assessment never says when they change or whether any rule reads them.
- **Options:** increment on pay/expire only; also adjust on refund; invent discounts or limits based on the counters.
- **Decision:**
  1. **`completedOrdersCount` +1** when payment succeeds (`paid` / order `completed`).
  2. **`abandonedOrdersCount` +1** when payment expires (`expired` / order `cancelled`).
  3. A **failed** payment attempt does not change either counter (the order can still be paid).
  4. A **refund** does not change either counter in this sprint (A-16 may revisit).
  5. **No business rule** in this module reads the counters (no tiered discount, no purchase limit). They are maintained so the existing fields stay meaningful.
- **Why:** the obvious meaning of the names, without inventing promotions the PDF does not describe.
- **Trade-offs / limitations:** after a refund, `completedOrdersCount` still includes that order; acceptable until A-16 says otherwise.

### D-12 — Payment simulation: explicit API endpoints

- **Status:** Decided (2026-12-06)
- **Context:** no real payment provider (P-04); the UI must offer simulate success/failure (A-02, A-10). Need a clear way to demonstrate payment without cloud services.
- **Options:** (A) HTTP endpoints that apply the desired result; (B) a `PaymentGateway` interface with an in-process fake; (C) a separate process posting webhooks.
- **Decision:** **(A).** Endpoints such as `POST /orders/:id/pay` with a body `{ "result": "success" | "failure" }` (exact path fixed at implementation). Requires `X-Customer-Email`; only the owning customer; only while `paymentStatus` is `pending` or `failed` and `now < expiresAt` (A-12). Conditional status update (D-14): success → `paid` + `completed` and `completedOrdersCount + 1` (A-13); failure → `failed`. The UI calls only actions listed in `availableActions`. No gateway interface or webhook simulator in this sprint.
- **Why:** matches how the evaluator and the SPA will trigger the simulation; easy to test with `inject()` / curl; a gateway abstraction would be unused complexity locally.
- **Trade-offs / limitations:** does not model an async provider or webhooks (noted for production readiness). Idempotency of pay is the conditional update, not an Idempotency-Key (D-16).

### D-10 — Expiry job: periodic scan and conditional update

- **Status:** Decided (2026-12-06)
- **Context:** unpaid orders must expire independently of the browser and of API request handling (P-02, P-03, I-03); several worker instances must not expire the same order twice (I-01); restarts must still catch overdue orders (I-05). D-08/D-09 already chose a worker process and PostgreSQL-backed scheduled jobs without a queue library.
- **Options:** (A) periodic scan of due orders; (B) one scheduled row per order at `expiresAt` with `SKIP LOCKED`; (C) in-API timers.
- **Decision:** **(A).**
  1. The worker runs `expireUnpaidOrders` on a short interval (about 5 seconds locally; configurable).
  2. Each pass loads candidates: `paymentStatus` in (`pending`, `failed`) and `expiresAt <= now`.
  3. For each candidate, **one transaction**: conditional `updateMany` to `expired` + `cancelled` only if still `pending`/`failed`; if affected count is 1, release stock, clear coupon `usedAt` (A-12), and increment `abandonedOrdersCount` (A-13). If count is 0, another worker or a payment already won — no side effects.
  4. **Double protection with the API** (A-12): pay is rejected when `now >= expiresAt` even before the job runs.
  5. No per-order delayed-job table in this sprint.
- **Why:** matches D-09 with the least new machinery; conditional updates give multi-instance safety; overdue rows remain in the database so a restarted worker still expires them on the next scan.
- **Trade-offs / limitations:** expiry can lag by up to one scan interval (acceptable and documented). Under huge volume a per-order schedule or `SKIP LOCKED` claim queue would scale better — production note, not needed for this catalogue.

### D-18 — Keeping order status fresh in the UI

- **Status:** Decided (2026-12-06); list behaviour confirmed S5 (2026-12-06).
- **Context:** payment and expiry change the order without a full page reload (M-03); TanStack Query is already used (D-17). Detail vs list need different freshness.
- **Options (detail, S3):** (A) refresh button only; (B) short polling while payable plus a refresh button; (C) SSE/WebSocket.
- **Options (list, S5):** (A) refresh button only; (B) refresh plus refetch on window focus / route revisit; (C) poll the list while any row on the page is `pending`/`failed`.
- **Decision:**
  1. **Order detail (S3):** **(B).** While `paymentStatus` is `pending` or `failed`, TanStack Query refetches about every 3–5 seconds; polling stops once payment is terminal (`paid`, `expired`, `refunded`). Manual Refresh remains.
  2. **“My orders” list (S5):** **(B).** Manual Refresh plus refetch when the window regains focus or the user navigates back to the list. **No** list polling.
  3. No SSE or WebSocket anywhere in this module.
- **Why:** detail is where countdown and pay actions matter, so light polling is worth it; the list is overview-only and polling every page would multiply GETs for little gain; focus/route refetch covers “I paid in another tab / came back”.
- **Trade-offs / limitations:** list can stay stale until focus, navigation, or Refresh (accepted). Not instantaneous on detail (up to one poll interval).

### A-14 — Confirmation email content and rules

- **Status:** Decided (2026-12-06)
- **Context:** after successful payment, send a confirmation email with order details (E-01); English (A-22); email delivery may be simulated (E-05).
- **Options:** plain text vs HTML; one email vs many; whether to send a refund email (not required by the PDF).
- **Decision:**
  1. **One** confirmation email per paid order, to the customer's email.
  2. **Plain text** body including: order id, currency, line items (name, quantity, line amounts), discount total, VAT rate and amount, total payable (from the order snapshot).
  3. **No refund email** in this module; documented as a known limitation (refund still updates order/payment state in A-16).
- **Why:** matches §7.3 without a template engine or extra notification types the assessment does not ask for.
- **Trade-offs / limitations:** no HTML branding; refunds are silent by email. Outbox and retries are D-11 / A-15.

### A-15 — Email retry policy and permanent failure

- **Status:** Decided (2026-12-06)
- **Context:** temporary email failures must not lose the notification (E-04); failures must not change payment or order status (E-03).
- **Options:** fewer attempts; unlimited retries; manual resend endpoint.
- **Decision:**
  1. At most **5** send attempts per outbox message.
  2. **Exponential backoff** between attempts (for example ~10s, 30s, 2min, 10min, 30min; exact delays fixed at implementation).
  3. After the limit: outbox row marked **permanently failed**; the paid order is unchanged.
  4. **No** customer-facing manual resend in this sprint (demo via configurable provider failure + worker behaviour).
- **Why:** enough attempts to show recovery from temporary failure and a clear permanent-failure state, without extra UI.
- **Trade-offs / limitations:** no operator resend tool. Exact backoff constants and outbox columns are D-11.

### A-16 — Full refund eligibility and effects

- **Status:** Decided (2026-12-06)
- **Context:** a customer may request a full refund of a successfully paid order (F-01); partial refunds are out of scope (F-03). Status target already in A-10; stock release on refund in A-06; no refund email (A-14).
- **Options:** restore vs keep coupon; adjust vs leave counters; time-limited refund window.
- **Decision:**
  1. Allowed only when `paymentStatus = paid` (and thus `orderStatus = completed`); **once**; **no** refund deadline.
  2. On success: `paymentStatus = refunded`, `orderStatus = cancelled` (A-10); **restore stock** for each line (A-06); **do not** clear coupon `usedAt` (the purchase happened; contrast A-12 expiry); **do not** change `completedOrdersCount` / `abandonedOrdersCount` (A-13).
  3. A second refund attempt → **409** with a stable code (e.g. `ORDER_ALREADY_REFUNDED`). Non-paid orders → **409** `ORDER_NOT_REFUNDABLE`.
- **Why:** full undo of fulfilment stock without rewriting “completed purchase” history or reopening a spent coupon; matches the assessment’s full-refund-only scope.
- **Trade-offs / limitations:** no partial refunds; no refund email; completed counter stays elevated after refund. Processing sync vs async is D-13.

### D-11 — Email outbox, worker dispatch, simulated provider

- **Status:** Decided (2026-12-06)
- **Context:** confirmation must not delay or risk payment (E-02, E-03); temporary failures must retry without losing the message (E-04); delivery may be simulated (E-05). D-09 already chose a PostgreSQL outbox processed by the worker.
- **Options:** log-only without a table; external queue; HTML inbox UI.
- **Decision:**
  1. On pay **success**, in the **same transaction** as the status update: insert one `EmailOutbox` row (unique per `orderId`) with recipient, subject, plain-text body (A-14), `status = pending`, `attempts = 0`, `nextAttemptAt = now`.
  2. The worker job `dispatchPendingEmails` claims due rows (`pending` or retryable with `nextAttemptAt <= now`) safely under concurrency (`FOR UPDATE SKIP LOCKED` or equivalent conditional claim), calls a **`sendEmail` port**.
  3. **Simulated provider:** logs the message; can be forced to fail for the first N attempts via config (e.g. `EMAIL_FAIL_TIMES`) so retries and permanent failure (A-15) are demonstrable.
  4. Success → `status = sent`. Failure → increment attempts, set `lastError`, schedule next attempt with A-15 backoff; after max attempts → `status = failed` (permanent). Payment/order never change.
  5. No separate “inbox” UI; the worker log (and tests) are enough to show delivery.
- **Why:** classic transactional outbox with the least moving parts; unique `orderId` prevents duplicate confirmation emails; configurable failure proves E-04 without a real ESP.
- **Trade-offs / limitations:** no HTML preview mailbox; production would relay the outbox to a managed queue + provider (architecture.md). Exact Prisma/SQL claim shape is fixed at implementation.

### D-13 — Refund processing: synchronous API simulation

- **Status:** Decided (2026-12-06)
- **Context:** full refund processing is simulated locally (F-02); business effects are A-16; payment simulation is already a synchronous API call (D-12).
- **Options:** (A) synchronous endpoint; (B) enqueue and worker; (C) enqueue with UI polling.
- **Decision:** **(A).** `POST /orders/:id/refund` (exact path at implementation) with `X-Customer-Email`, owner-only. In one transaction: conditional update `paid` → `refunded` + `cancelled`, restore stock (A-16). No refund outbox and no simulated refund-provider failure in this sprint. The UI shows **Request refund** from `availableActions`.
- **Why:** same shape as pay; the assessment asks to simulate processing, not an async PSP; a queue would add delay and code without a requirement.
- **Trade-offs / limitations:** no “refund pending” state. Production would call a payment provider and may confirm via webhook (architecture / readiness).

### D-22 — Minimum observability

- **Status:** Decided (2026-12-06)
- **Context:** multiple instances, restarts and temporary failures must be operable without attaching a debugger (I-05, I-07); structured logs were already a reason for Fastify (D-06); a health route already exists from S1.
- **Options:** separate `/live` vs `/ready`; plain console vs structured JSON; no correlation vs `X-Request-Id`; full metrics/APM stack vs none locally.
- **Decision:**
  1. **Health:** keep a single **`GET /health`** that checks the database (`SELECT 1`) and returns 200 `{ status: "ok" }` or 503 `{ status: "unavailable" }`. No separate live/ready split in this sprint.
  2. **API logs:** Fastify **Pino** JSON; include useful business fields on order flows where practical (`orderId`, outcome); do not log secrets or full card data (none exist here). Customer email may appear as the identity header value already used by the API — treat as operational identity, not dump PII beyond that.
  3. **Correlation:** accept or generate **`X-Request-Id`** per HTTP request; echo it on the response; attach it to request logs.
  4. **Worker logs:** same Pino style for jobs (`expireUnpaidOrders`, `dispatchPendingEmails`), with `job` and `orderId` (or batch counts) so failures are visible without going through the API.
  5. **Metrics / APM / OpenTelemetry:** **out of local scope**; noted for production in architecture (D-23).
- **Why:** answers “is this instance fit for traffic?” and “can I follow one order in the logs?” with the least new machinery; health and Pino are already in place.
- **Trade-offs / limitations:** no dashboards or traces locally; log volume is stdout only. Redaction policy stays light (no payment PAN to redact).

### D-24 — Production readiness list

- **Status:** Decided (2026-12-07)
- **Context:** §8.6 asks what is needed to operate for real; D-23 already splits implemented / simulated / to introduce. The list lives in [architecture.md](architecture.md).
- **Options:** a long runbook; only infra bullets; must-have vs nice-later split.
- **Decision:** short **Must before production** and **Nice later** lists in `architecture.md`:
  - **Must:** real auth (session; drop email lookup; owner-scoped lists); real PSP + webhooks with idempotency; real ESP; outbox relay to managed queue + DLQ; CDN + load balancer; multi-instance API/worker; managed PostgreSQL with backups; metrics/alerts; rate limiting; `npm audit` in CI; Orders↔catalogue/customer writes via owning-module API or events (not cross-table writes).
  - **Nice later:** refund confirmation email; formal accessibility pass; browser E2E suite — do not block calling the system “production-shaped”.
- **Why:** matches what we already simulated or deferred; evaluators see priorities without a novel product roadmap.
- **Trade-offs / limitations:** not an ops playbook (no on-call rotation, SLOs, or cost estimates).

### A-17 — Order list: pagination, filters, sort

- **Status:** Decided (2026-12-06)
- **Context:** “My orders” lists the identified customer’s orders (M-01; identity and scope already in A-01 / D-16). Pagination and filters were deferred to S5.
- **Options:** no pagination vs offset vs cursor; no filter vs `orderStatus` vs `paymentStatus` vs both; fixed vs multi-field sort.
- **Decision:**
  1. **Offset pagination:** query params `page` (1-based) and `pageSize` (default **10**, max **50**); response includes total count (or equivalent) so the UI can page.
  2. **Optional filter** by `paymentStatus` only (e.g. pending / paid / expired / failed / refunded).
  3. **Sort** fixed: `createdAt` descending.
  4. Identity: **`X-Customer-Email`** (same as other customer-scoped routes).
  5. List payload (per row): `id`, `createdAt`, `totalPayableMinor`, `currency`, `orderStatus`, `paymentStatus` — enough for the list UI; detail remains the order page.
- **Why:** covers the requirement without a query-builder or multi-sort UI; payment status is what the customer cares about while waiting to pay or after refund; offset is enough at demo catalogue size.
- **Trade-offs / limitations:** no `orderStatus` filter and no cursor pagination (deep pages can drift under concurrent inserts — irrelevant here). List refresh behaviour is D-18 (S5 revisit).

### A-21 — Out of scope and known limitations (v1)

- **Status:** Decided (2026-12-06); public wording polished in S7 with the documentation pass (D-01).
- **Context:** G-08 / DL-05 ask for explicit limitations and priorities; items were scattered across trade-offs. S5 consolidates a working list; S7 shortens what the evaluator sees.
- **Options:** keep only PDF “out of scope” lines vs also list our accepted simplifications; invent extra product features as scope vs stay honest about gaps.
- **Decision — out of scope:**
  - Registration, authentication, access management (B-04).
  - Customer and product management / CRUD (B-04).
  - Partial refunds (F-03).
  - Shipping, tracking, `shipped` / `delivered` statuses.
  - Reduced / zero / exempt VAT; VAT-inclusive catalogue prices.
  - Real payment gateway and real email service provider.
  - CDN, load balancer, APM / metrics stack locally (production diagram only).
- **Decision — known limitations (accepted):**
  - Email identifies but does not authenticate; knowing an email allows acting as that customer (A-01).
  - Email lookup can enumerate whether an address is a customer.
  - No cart-level stock reservation (contention only at create).
  - Expiry may lag by up to one worker scan interval (D-10).
  - “My orders” list may stay stale until focus, navigation, or Refresh (D-18).
  - No refund confirmation email; no payment-attempt history (A-14, A-11).
  - Coupons: single-use assumption; refund keeps `usedAt` (A-07, A-16).
  - Refund does not adjust `completedOrdersCount` (A-13 / A-16).
  - Pay and refund are synchronous simulations (no provider webhooks) (D-12, D-13).
  - Outbox + DB poll instead of a broker; email delivery simulated (D-09, D-11).
  - No browser end-to-end test suite (D-19).
- **Why:** one place to point evaluators and ourselves; matches what we already chose rather than expanding scope.
- **Trade-offs / limitations:** this entry is the source list; S7 still decides which docs are shared vs summarised vs kept private so the delivery is not prolix (see todo / S7 doc review).
