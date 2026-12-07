# Fena Assessment — Orders Module

Orders for an existing e-commerce project: catalogue and cart, VAT and coupons,
payment simulation with automatic expiry, confirmation email with retries, full
refunds, and order management.

**Stack:** Node.js 22, TypeScript, Fastify, Prisma, PostgreSQL 17 (Docker),
React, Vite, TanStack Query. Choices and reasons: [docs/decisions.md](docs/decisions.md).

## Setup

Needs Node.js 22 (`.nvmrc`) and Docker (PostgreSQL only).

```bash
docker compose up -d   # PostgreSQL 17 on port 5433
npm install
npm run dev            # migrate + seed if empty, then web, API and worker
```

Open http://localhost:5173 (API on 3001; `/api` is proxied).

| Command | What it does |
| ------- | ------------ |
| `npm test` | API tests (`orders_test` DB) and web tests |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm run db:reset` | Recreate the DB and reload seed data |

No `.env` required. Optional: `DATABASE_URL`, `API_PORT` (3001), `DB_PORT` (5433),
`ORDER_EXPIRY_MINUTES` (10), `EXPIRY_SCAN_INTERVAL_MS` / `EMAIL_SCAN_INTERVAL_MS` (5000),
`EMAIL_FAIL_TIMES` (0).

## Try the order flow

Seed customers: `alice.gb@example.com` (GBP), `declan.ie@example.com` (EUR).

1. Catalogue → cart → **Checkout**.
2. Seed email → review (optional coupon `WELCOME10` for Declan) → **Create order**.
3. **Simulate failed** then **successful payment** (retry until the window ends).
4. **Request refund** on a paid order (stock restored; coupon stays used).
5. Order page polls every few seconds while payment is open; **My orders** uses Refresh / focus (no list polling).

**Expiry demo:** `ORDER_EXPIRY_MINUTES=1 EXPIRY_SCAN_INTERVAL_MS=2000 npm run dev`, create an order and wait ~1 minute without paying.

**Email retry demo:** `EMAIL_FAIL_TIMES=2 EMAIL_SCAN_INTERVAL_MS=2000 npm run dev`, pay successfully; worker JSON logs show retries then `sent`. Payment stays `paid`.

## Architecture

Production-oriented diagram (implemented / simulated / to introduce), flows,
domain statuses and **production readiness**: [docs/architecture.md](docs/architecture.md).

Locally: React SPA + Fastify API + worker process + PostgreSQL. Payment and email
providers are simulated; auth is the `X-Customer-Email` header.

## Key decisions and assumptions

Full log with IDs: [docs/decisions.md](docs/decisions.md). Highlights:

- Customer identified by email only (no auth in scope); country/currency/VAT from the customer record.
- Prices in integer minor units; VAT after discount; GB 20% / IE 23%.
- Stock reserved on create; released on expiry or full refund; coupons single-use (`usedAt`).
- API + separate worker; expiry by periodic scan; confirmation email via transactional outbox.
- Payment and refund are synchronous simulations; UI actions come from the API (`availableActions`).

## Limitations (A-21)

**Out of scope:** registration/auth, customer/product CRUD, partial refunds, shipping, real PSP/ESP, APM locally.

**Accepted simplifications:** email is not proof of ownership; no cart-level stock hold; expiry may lag one worker interval; list can stay stale until focus/Refresh; no refund email; pay/refund have no provider webhooks; outbox polled in-process instead of a broker; no browser E2E suite.

## Testing

Risk-based scenarios (D-19), not coverage chasing. Vitest: pure unit rules, real PostgreSQL for concurrency, Fastify `inject()` for API, a little React Testing Library. Priority: money/VAT, coupons, stock races, pay vs expiry, worker/email concurrency, refund once, validations.

**Not automated:** browser E2E, visual polish, formal a11y, load. See also [docs/requirements.md](docs/requirements.md) (§7 evidence).

## Production readiness

Must-haves (auth, real PSP/ESP, queue relay, CDN/LB, managed DB, metrics, rate limits, module boundaries) and nice-laters: [docs/architecture.md](docs/architecture.md#production-readiness-d-24).

## AI-assisted development

AI proposed; I decided and verified. Representative corrections, research questions and decisions: [docs/ai-usage.md](docs/ai-usage.md).

## Assessment deliverables (§8)

| § | Deliverable | Where |
| - | ----------- | ----- |
| 8.1 | Source code | this repository |
| 8.2 | Setup | [Setup](#setup) |
| 8.3 | Architecture diagram | [docs/architecture.md](docs/architecture.md) |
| 8.4 | Decisions, assumptions, limitations | this README + [docs/decisions.md](docs/decisions.md) |
| 8.5 | Tests and approach | [Testing](#testing) |
| 8.6 | Production readiness | [docs/architecture.md](docs/architecture.md#production-readiness-d-24) |
| 8.7 | AI usage | [docs/ai-usage.md](docs/ai-usage.md) |

Requirement traceability: [docs/requirements.md](docs/requirements.md).
