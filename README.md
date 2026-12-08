# Fena Assessment — Orders Module

Orders for an existing e-commerce app: catalogue/cart, VAT and coupons, payment
simulation with expiry, confirmation email with retries, full refunds, and
order management.

**Stack:** Node 22, TypeScript, Fastify, Prisma, PostgreSQL 17 (Docker), React,
Vite, TanStack Query.

## Setup (§8.2)

Needs Node.js 22 (`.nvmrc`) and Docker.

```bash
docker compose up -d   # PostgreSQL on host port 5433
npm install
npm run dev            # migrate + seed if empty; web + API + worker
```

Open http://localhost:5173 (API `:3001`; `/api` proxied).

| Command | Purpose |
| ------- | ------- |
| `npm test` | API + web tests (API uses `orders_test` DB) |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint |
| `npm run db:reset` | Recreate DB and reload seed |

Optional env: `DATABASE_URL`, `API_PORT`, `DB_PORT`, `ORDER_EXPIRY_MINUTES` (10),
`EXPIRY_SCAN_INTERVAL_MS` / `EMAIL_SCAN_INTERVAL_MS` (5000), `EMAIL_FAIL_TIMES` (0).

**Seed:** `alice.gb@example.com` (GBP), `declan.ie@example.com` (EUR); coupon `WELCOME10` (Declan).

**Happy path:** catalogue → cart → checkout (email) → review → create → simulate
fail then pay → refund. Order detail polls while payable; My orders uses focus/Refresh.

**Expiry demo:** `ORDER_EXPIRY_MINUTES=1 EXPIRY_SCAN_INTERVAL_MS=2000 npm run dev`.  
**Email retry demo:** `EMAIL_FAIL_TIMES=2 EMAIL_SCAN_INTERVAL_MS=2000 npm run dev` (watch worker logs).

## Deliverables

| § | Where |
| - | ----- |
| 8.3 Architecture (implemented / simulated / to introduce) | [docs/architecture.md](docs/architecture.md) |
| 8.4 Decisions, assumptions, limitations | [docs/decisions.md](docs/decisions.md) |
| 8.5 Tests | below |
| 8.6 Production readiness | [docs/architecture.md](docs/architecture.md#production-readiness) |
| 8.7 AI usage | [docs/ai-usage.md](docs/ai-usage.md) |

## Testing (§8.5)

Risk-based Vitest: pure pricing/VAT/coupon rules; real PostgreSQL for stock and
pay-vs-expiry races; Fastify `inject()` for the API; a little React Testing Library.
Priority: money, coupons, concurrency, expiry, email retries, single refund.

**Not automated:** browser E2E, visual polish, formal a11y, load.
