# Fena Assessment — Orders Module

Orders module for an existing e-commerce project: order creation with VAT and
coupons, payment simulation with automatic expiry, confirmation emails with
retries, full refunds and order management.

**Stack:** Node.js + TypeScript, React. Remaining choices are recorded in
[docs/decisions.md](docs/decisions.md).

> Status: in development. Architecture and test notes are added as the sprints
> are delivered.

## Setup

Requirements: Node.js 22 (see `.nvmrc`) and Docker (only for the PostgreSQL database).

```bash
docker compose up -d   # PostgreSQL 17 on port 5433
npm install
npm run dev            # migrations + initial data (only if empty), then web, API and worker
```

Open http://localhost:5173. The API listens on port 3001 (the web app proxies `/api` to it).

| Command                              | What it does                                                                    |
| ------------------------------------ | ------------------------------------------------------------------------------- |
| `npm test`                           | API tests (they create and use a separate `orders_test` database) and web tests |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint checks                                                    |
| `npm run db:reset`                   | Recreates the development database and reloads the initial data                 |

No `.env` file is needed. Optional variables: `DATABASE_URL` (default: the Docker database),
`API_PORT` (default 3001), `DB_PORT` (host port of the Docker database, default 5433),
`ORDER_EXPIRY_MINUTES` (default 10), `EXPIRY_SCAN_INTERVAL_MS` (default 5000),
`EMAIL_SCAN_INTERVAL_MS` (default 5000), `EMAIL_FAIL_TIMES` (default 0; simulated send failures).

_Setup is verified from a clean clone in Sprint 7._

## Testing

Approach (D-19): choose scenarios by **risk**, not by coverage percentage.

| Level | What | Tooling |
| ----- | ---- | ------- |
| Unit | Pricing, coupons, item limits, status transitions | Vitest, no database |
| Integration | Stock reservation, pay vs expiry, worker side effects, email outbox | Vitest + real PostgreSQL (`orders_test`) |
| API | Routes, validation, identity, error shape | Fastify `inject()` |
| Frontend | A few critical UI behaviours | React Testing Library |

Priority scenarios: money and VAT; coupons; stock concurrency / oversell rule; pay racing expiry; expiry/email under concurrent workers; refund once; basic validations.

**Not automated:** browser end-to-end, visual design, formal accessibility, load. §7 is also walked with a manual checklist in Sprint 6.

## Try the order flow

Seed customers include `alice.gb@example.com` (GBP) and `declan.ie@example.com` (EUR).

1. Browse the catalogue, add products to the cart, open **Checkout**.
2. Enter a seed email → review totals (optional coupon, e.g. `WELCOME10` for Declan) → **Create order**.
3. On the order page, use **Simulate successful payment** or **Simulate failed payment** (retry until the window ends).
4. After a successful payment, use **Request refund** if you want a full refund (stock restored; coupon stays used).
5. The order page refreshes every few seconds while payment is still open (D-18).
6. Open **My orders** to see your list (newest first). Filter by payment status; use **Refresh** or leave and return to the tab to update the list (no list polling).

### Demonstrate expiry without the browser

The worker process (started by `npm run dev`) expires unpaid orders past `expiresAt` on its own scan interval. For a quick demo:

```bash
# Short window + frequent scan (in the same shell before npm run dev, or in .env)
ORDER_EXPIRY_MINUTES=1 EXPIRY_SCAN_INTERVAL_MS=2000 npm run dev
```

Create an order and wait about a minute without paying: payment becomes `expired`, stock is released, and a used coupon is restored. Automated coverage: `apps/api/tests/expire-orders.test.ts`.

### Demonstrate confirmation email retries

On successful payment the API writes a row to the email outbox in the same transaction; the worker sends it. Watch the worker stdout for JSON lines with `"job":"dispatchPendingEmails"`. To force temporary failures then success:

```bash
EMAIL_FAIL_TIMES=2 EMAIL_SCAN_INTERVAL_MS=2000 npm run dev
```

Pay an order: the first two dispatch attempts fail; a later attempt sends. Payment stays `paid` either way. Automated coverage: `apps/api/tests/dispatch-emails.test.ts`.

## Assessment deliverables

| §   | Deliverable                         | Where                                       |
| --- | ----------------------------------- | ------------------------------------------- |
| 8.1 | Source code                         | this repository                             |
| 8.2 | Setup instructions                  | [Setup](#setup)                             |
| 8.3 | Architecture diagram                | `docs/architecture.md` (S1 draft, S7 final) |
| 8.4 | Decisions, assumptions, limitations | [docs/decisions.md](docs/decisions.md)      |
| 8.5 | Automated tests and approach        | README, "Testing" section (S6)              |
| 8.6 | Production readiness                | `docs/architecture.md` (S7)                 |
| 8.7 | AI-assisted development             | [docs/ai-usage.md](docs/ai-usage.md)        |

Every requirement of the assessment is traced to its decision and delivery
status in [docs/requirements.md](docs/requirements.md).
