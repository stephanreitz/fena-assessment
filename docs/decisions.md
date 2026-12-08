# Decisions and assumptions

§8.4 / DL-05 — kept short (DL-09). Sprint-by-sprint narratives are private, not
required reading.

## Technology (why)

| Area | Choice | Why |
| ---- | ------ | --- |
| Repo | npm workspaces (`apps/api`, `apps/web`) | One clone, one install |
| Runtime | Node 22 + TypeScript strict | Assessment stack; catch money/status mistakes early |
| API | Fastify + zod | Small surface, solid validation, easy `inject()` tests |
| DB | PostgreSQL 17 (Docker) + Prisma | Fits orders/stock; migrations without hand-rolled SQL |
| Processes | API + separate worker | Expiry/email independent of HTTP; multi-instance ready |
| Async | DB outbox / due rows (no local broker) | Durable intent; broker is a production relay |
| Expiry | Periodic scan + conditional `UPDATE` | Safe with several workers |
| Money | Integer minor units; pure helpers | No floats; VAT after discount (GB 20% / IE 23%) |
| Stock | Conditional decrement in a transaction | Prevents oversell |
| Frontend | React, Vite, TanStack Query, Tailwind | Assessment UI stack; simple responsive layout |
| Tests | Vitest + real PG for races; no browser E2E | Focus on money/concurrency/failures |

## Business assumptions

- Email stands in for the authenticated customer (`X-Customer-Email`); no staff UI.
- Country, currency and VAT come from the customer record (GB 20% / IE 23%).
- Browse may use a temporary currency; after identify, lock to account currency.
- Missing catalogue price in that currency ⇒ cannot buy; order stores a snapshot.
- Coupons: typed code; owned by customer; not expired; single-use (`usedAt`); category match when set; refund does not clear `usedAt`.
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
- In-process outbox poll
- No browser E2E
- No API rate limiting locally
- No dedicated CORS locally (API binds `127.0.0.1`; web uses the Vite `/api` proxy — add both before exposing the API; see architecture readiness)
- `GET /products` is unpaginated (acceptable for the small seed catalogue)

Production must-haves: [architecture.md](architecture.md#production-readiness).
