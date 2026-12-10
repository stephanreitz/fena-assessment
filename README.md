# Fena Assessment — Orders Module

Orders for an existing e-commerce app: catalogue/cart, VAT and coupons, payment
simulation with expiry, confirmation email with retries, full refunds, and
order management.

**Stack:** Node 22, TypeScript, Fastify, PostgreSQL 17 (Docker) with `pg` and explicit SQL, React,
Vite, TanStack Query.

## Deliverables

| §                                                         | Where                                                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| 8.1 Source code on GitHub                                 | [stephanreitz/fena-assessment](https://github.com/stephanreitz/fena-assessment) (`main`) |
| 8.2 Setup instructions                                    | [below](#setup-82)                                                                       |
| 8.3 Architecture (implemented / simulated / to introduce) | [docs/architecture.md](docs/architecture.md)                                             |
| 8.4 Decisions, assumptions, limitations                   | [docs/decisions.md](docs/decisions.md)                                                   |
| 8.5 Tests                                                 | [below](#testing-85)                                                                     |
| 8.6 Production readiness                                  | [docs/architecture.md](docs/architecture.md#production-readiness)                        |
| 8.7 AI usage                                              | [docs/ai-usage.md](docs/ai-usage.md)                                                     |

## Setup (§8.2)

Needs **Node.js 22** (`.nvmrc`) plus Docker. No `.env` required:
defaults match Compose. Optional overrides: copy [`.env.example`](.env.example)
to `.env`.

```bash
docker compose up -d   # PostgreSQL on host port 5433
npm install
npm run dev            # migrate + seed if empty; web + API + worker
```

Open http://localhost:5173 (API `:3001`; `/api` proxied).

| Command                              | Purpose                                     |
| ------------------------------------ | ------------------------------------------- |
| `npm test`                           | API + web tests (API uses `orders_test` DB) |
| `npm run typecheck` / `npm run lint` | TypeScript / ESLint                         |
| `npm run db:reset`                   | Recreate DB, apply migrations, reload seed  |

Optional env (see `.env.example`): `DATABASE_URL`, `API_PORT`, `DB_PORT`,
`ORDER_EXPIRY_MINUTES` (10), `EXPIRY_SCAN_INTERVAL_MS` /
`EMAIL_SCAN_INTERVAL_MS` (5000), `EMAIL_FAIL_TIMES` (0).

**Seed (demo data):**

| Customer                | Currency / VAT | Coupons                                                    |
| ----------------------- | -------------- | ---------------------------------------------------------- |
| `alice.gb@example.com`  | GBP / GB 20%   | `WELCOME10` (all), `SOFA20` (furniture), `OLD15` (expired) |
| `brian.ie@example.com`  | EUR / IE 23%   | `TECH15` (electronics), `BLACK25` (expired)                |
| `cara.gb@example.com`   | GBP / GB 20%   | none                                                       |
| `declan.ie@example.com` | EUR / IE 23%   | `WELCOME10` (all)                                          |

Products with edge cases: Smart Speaker (GBP price only), Desk Lamp (EUR price
only), Limited Edition Armchair (out of stock), Pre-order Monitor (out of stock
but sellable), Designer Floor Lamp (last unit), Ceramic Mug Set (no category).

**Happy path:** catalogue → cart → checkout (email) → review → create → simulate
fail then pay → refund. Order detail polls while payable; My orders refetches on focus.

**Expiry demo:** `ORDER_EXPIRY_MINUTES=1 EXPIRY_SCAN_INTERVAL_MS=2000 npm run dev`.
**Email demo:** after a successful payment, the worker prints the simulated
confirmation email (recipient, subject, and full body text with order details)
to its terminal.

**Email retry demo:** `EMAIL_FAIL_TIMES=2 EMAIL_SCAN_INTERVAL_MS=2000 npm run dev`.
The first two dispatch attempts fail on purpose; the worker retries later from
the outbox and the order still stays `paid` the whole time.

## Testing (§8.5)

**How to run** (PostgreSQL from Setup must be up — API tests use the `orders_test`
database):

```bash
docker compose up -d   # if not already running
npm test               # API + web (Vitest)
```

API tests recreate `orders_test` from the migrations on every run.

Risk-based Vitest: pure pricing/VAT/coupon rules; real PostgreSQL for stock and
pay-vs-expiry races; Fastify `inject()` for the API; a little React Testing Library.
Priority: money, coupons, concurrency, expiry, email retries, single refund.

For §7.3, the email provider is intentionally simulated locally: there is no
real mailbox delivery, but the full confirmation email content is written to the
worker log. Temporary failures are handled through the outbox + retries, so
payment completion does not wait for email delivery and notifications are not
lost on a transient failure.

**Not automated:** browser E2E, visual polish, formal a11y, load.
