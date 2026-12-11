# Decisions and assumptions

Key decisions, assumptions and known limitations (§8.4).

## Technology (why)

| Area           | Choice                                                                     | Why                                                                                                                                                                                                                                                                                           |
| -------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repo           | npm workspaces (`apps/backend`, `apps/web`)                                | One clone, one install                                                                                                                                                                                                                                                                        |
| Runtime        | Node 22 + TypeScript strict                                                | Assessment stack; catch money/status mistakes early                                                                                                                                                                                                                                           |
| API            | Fastify + zod                                                              | Small surface, solid validation, easy `inject()` tests                                                                                                                                                                                                                                        |
| DB             | PostgreSQL 17 (Docker) + `pg` with explicit SQL                            | Atomic and conditional statements are visible in the code; no generated client to keep in sync                                                                                                                                                                                                |
| Code structure | Pure rules in `domain/`, use cases, explicit SQL in `persistence/`         | Business rules are unit-tested without a database. Use cases depend on the typed functions in `persistence/`, not on SQL, so an ORM could replace the SQL by rewriting that folder; the email sender sits behind an `EmailProvider` port, so the simulator can be swapped for a real provider |
| Schema         | Versioned SQL migrations + small runner (`schema_migrations`)              | Simple and reviewable; each file runs in a transaction                                                                                                                                                                                                                                        |
| Times          | `timestamptz` (absolute instants)                                          | Correct across time zones                                                                                                                                                                                                                                                                     |
| Processes      | API + one job process (worker), same codebase                              | Expiry/email independent of HTTP; no extra service; multi-instance ready                                                                                                                                                                                                                      |
| Async          | PostgreSQL is the queue: outbox rows claimed with `FOR UPDATE SKIP LOCKED` | No broker and no scheduler service; a relay to a managed queue is a production option, not a requirement. Each outbox row stores the rendered message: a record of exactly what was sent, and identical retries                                                                               |
| Expiry         | Periodic scan + conditional `UPDATE`                                       | Safe with several workers                                                                                                                                                                                                                                                                     |
| Money          | Integer minor units; pure helpers                                          | No floats; VAT after discount (GB 20% / IE 23%)                                                                                                                                                                                                                                               |
| Stock          | Conditional decrement in a transaction                                     | Prevents oversell                                                                                                                                                                                                                                                                             |
| Idempotency    | `Idempotency-Key` header stored on the order, unique per customer          | A double click or network retry returns the same order instead of reserving stock twice; a column, not a table, because each key belongs to exactly one order                                                                                                                                 |
| Frontend       | React, Vite, TanStack Query, Tailwind                                      | Assessment UI stack; simple responsive layout                                                                                                                                                                                                                                                 |
| Tests          | Vitest + real PG for races; no browser E2E                                 | Focus on money/concurrency/failures                                                                                                                                                                                                                                                           |

## Business assumptions

- Email stands in for the authenticated customer (`X-Customer-Email`); no staff UI.
- Country, currency and VAT come from the customer record (GB 20% / IE 23%).
- Browse may use a temporary currency; after identify, lock to account currency.
- Missing catalogue price in that currency ⇒ cannot buy; order stores a snapshot.
- Coupons: typed code; modelled as a separate `DiscountCoupon` table with `customerId` FK (rather than a column on `Customer`) to enforce `UNIQUE(customerId, code)` and atomic single-use via conditional `usedAt` update; not expired; category match when set; refund does not clear `usedAt`.
- Stock reserved on create; released on expiry or full refund; no cart-level hold.
- Payment window: 10 minutes from **order creation**; fail is retryable until expiry.
- Pay/refund simulated on the API; refund once, full only; confirmation email via outbox (retries never undo payment).
- My orders: identified email, offset pagination, optional `paymentStatus` filter.
- Seed data is our own (PDF gave structures only).

## Known limitations

**Out of scope**

- Auth / registration
- Customer / product CRUD
- Partial refunds
- Shipping
- Real PSP / ESP

**Accepted**

- Email ≠ ownership proof (session email in `localStorage`; XSS on the origin can impersonate)
- Expiry may lag one scan (and processes due rows one transaction at a time — fine for demo scale)
- List refresh on focus only (no list polling)
- No provider webhooks
- Outbox polled on an interval (no push); a relay to a managed queue is optional if scale ever requires it
- No browser E2E
- No API rate limiting locally
- No dedicated CORS locally (API binds `127.0.0.1`; web uses the Vite `/api` proxy — add both before exposing the API; see architecture readiness)
- Migrations are forward-only (no down scripts)
- The email template lives in code: changing the wording needs a deploy (in production, templates hosted by the email provider, fed with the order data)
- Confirmation email is at-least-once: a crash between sending and marking the row as sent sends it again on the next pass (a real provider's idempotency key would dedupe)
- The simulated email failures (`EMAIL_FAIL_TIMES`) are counted in memory, so the count restarts with the worker
- `GET /products` is unpaginated (acceptable for the small seed catalogue)

Production must-haves: [architecture.md](architecture.md#production-readiness).
