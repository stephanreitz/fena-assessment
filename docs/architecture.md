# Architecture

Production-oriented view (§8.3 / §8.4 / §8.6). The file has two diagrams:

1. **How it runs today.** Matches the code in this repository, box by box.
2. **Production target.** What must be added or replaced before real traffic. None of it exists yet.

The **Components** table says, for each part, whether it is **implemented**, **simulated**, or **to introduce**. **Production readiness** lists must / nice later.

**Status colours:**

| Colour in the diagram | Meaning                                                         |
| --------------------- | --------------------------------------------------------------- |
| Green                 | **Implemented** (code exists in this repo)                      |
| Yellow / amber        | **Simulated** (behaviour exists; real vendor/service not wired) |
| Grey, dashed border   | **To introduce** before production                              |

Each chart has its own legend box.

## 1. How it runs today

```mermaid
flowchart LR
  subgraph legend [Status legend]
    LImpl["Implemented"]
    LSim["Simulated"]
  end

  Browser["Browser<br/>React SPA<br/>catalogue, cart, checkout, orders"]

  subgraph local ["apps/backend: one codebase, two processes"]
    API["API process<br/>Fastify routes, pricing,<br/>create / pay / refund"]
    Worker["Job process (worker)<br/>interval: expire unpaid orders<br/>interval: dispatch outbox emails"]
  end

  DB[("PostgreSQL 17 (Docker)<br/>orders, items, coupons,<br/>stock, outbox")]
  Mail["Email provider (port)<br/>simulated adapter: logs the full email"]

  Browser -->|"HTTP /api (Vite proxy)"| API
  API -->|"one transaction per use case"| DB
  Worker -->|"expire due orders"| DB
  Worker -->|"claim outbox rows (SKIP LOCKED)"| DB
  Worker -->|"send via EmailProvider"| Mail

  classDef impl fill:#d1fae5,stroke:#059669,color:#064e3b
  classDef sim fill:#fef3c7,stroke:#d97706,color:#78350f
  class Browser,API,Worker,DB,LImpl impl
  class Mail,LSim sim
```

Payment (the pay and refund endpoints) and identity (`X-Customer-Email`) are simulated inside the API process, so they have no box of their own.

Solid arrows: request/response or a transaction. Dotted arrows are not used in this view.

## 2. Production target

```mermaid
flowchart LR
  subgraph legend [Status legend]
    LImpl["Implemented (code in this repo)"]
    LTodo["To introduce"]
  end

  Browser["Browser<br/>React SPA"]
  CDN["CDN / static hosting"]
  LB["Load balancer"]
  API["API instances (N, stateless)<br/>pricing, create, pay/refund"]
  Worker["Job process instances (N)<br/>expiry + outbox dispatch<br/>row locks keep them safe<br/>or a scheduled function (cron)"]
  DB[("Managed PostgreSQL<br/>orders, outbox, customers, products")]
  Backup["Automated backups / PITR"]
  PSP["Payment provider<br/>hosted checkout, signed webhooks"]
  ESP["Email provider<br/>real delivery behind EmailProvider"]
  Auth["Auth service<br/>customer identity"]
  Secrets["Secret manager"]
  Obs["Logs, metrics, alerts"]

  Browser -->|static assets| CDN
  Browser -->|"HTTPS /api"| LB --> API
  Browser -->|"hosted checkout / card tokenization"| PSP
  PSP -.->|"webhook, signed and idempotent"| LB
  API -->|"session / token"| Auth
  API -->|"transactions + outbox"| DB
  API -->|"pay intent / refund"| PSP
  Worker -->|"expire orders, claim outbox"| DB
  Worker -->|"send confirmation"| ESP
  DB -.->|"automated backups"| Backup
  API -.-> Obs
  Worker -.-> Obs
  API -.-> Secrets
  Worker -.-> Secrets

  classDef impl fill:#d1fae5,stroke:#059669,color:#064e3b
  classDef todo fill:#f3f4f6,stroke:#6b7280,color:#374151,stroke-dasharray:4 3
  class Browser,API,Worker,DB,LImpl impl
  class CDN,LB,PSP,ESP,Auth,Secrets,Obs,Backup,LTodo todo
```

There is no managed queue, dead-letter queue or separate scheduler in either view. PostgreSQL is the queue (the outbox table), and one job process runs the interval jobs. Scaling out means more copies of the same process, which is safe because claims use `FOR UPDATE SKIP LOCKED` and state changes are conditional updates. For the same reason the job process could also run as a scheduled function (for example a serverless function triggered by cron): each pass is short and safe to repeat.

## Components

| Component                 | Responsibility                                                                     | Status                                                               |
| ------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| React SPA                 | Catalogue, cart, checkout, order page, My orders                                   | Implemented                                                          |
| API process               | Pricing, create, pay/refund transitions; stateless between requests                | Implemented                                                          |
| Job process (worker)      | Interval jobs: expire unpaid orders, dispatch confirmation emails                  | Implemented (same codebase, separate process, no separate scheduler) |
| PostgreSQL                | Orders, items, coupons, stock, customers, products, outbox                         | Implemented (Docker); managed service and backups to introduce       |
| Outbox (PostgreSQL table) | Email intent written in the payment transaction; the queue itself                  | Implemented                                                          |
| Payment                   | Pay success/failure and refund endpoints on the API                                | Simulated                                                            |
| Email provider            | `EmailProvider` port; simulated adapter logs the full email                        | Simulated (`EMAIL_FAIL_TIMES` forces failures)                       |
| Identity                  | Who the customer is                                                                | Simulated: `X-Customer-Email`                                        |
| Migrations                | Versioned SQL in `apps/backend/migrations`, applied automatically by `npm run dev` | Implemented                                                          |
| CDN / LB                  | Static hosting and HTTPS entry                                                     | To introduce                                                         |
| Container platform        | Run and scale N API and job-process instances                                      | To introduce (local processes today)                                 |
| Secret manager            | DB URLs, PSP/ESP credentials                                                       | To introduce                                                         |
| Backup / PITR             | Managed PostgreSQL backups                                                         | To introduce                                                         |
| Metrics / alerts          | Beyond structured logs and `/health`                                               | To introduce (`/health`, `X-Request-Id` and JSON logs exist)         |

## Code layout (`apps/backend`)

One backend package: a shared core with the business rules, and three entry points on top of it.
Entry points depend on the core; the core never depends on them.

| Folder                  | Holds                                                                  | Depends on                 |
| ----------------------- | ---------------------------------------------------------------------- | -------------------------- |
| `src/core/domain/`      | Pure rules: pricing, VAT, coupons, order states, email backoff. No I/O | nothing                    |
| `src/core/ports/`       | What the use cases need: `Database`, `EmailProvider`                   | domain types               |
| `src/core/use-cases/`   | Create, pay, refund, expire, dispatch, list, quote, read               | domain, ports, persistence |
| `src/core/persistence/` | SQL for PostgreSQL, one file per aggregate, plus the migration runner  | ports                      |
| `src/core/adapters/`    | `pg` implementation of `Database`; simulated `EmailProvider`           | ports                      |
| `src/api/`              | HTTP API process: Fastify app and routes (validation, HTTP mapping)    | use cases                  |
| `src/worker/`           | Job process: expiry and email dispatch on intervals                    | use cases                  |
| `src/cli/`              | Database commands (`db:setup`, `db:reset`)                             | persistence, seed          |
| `migrations/`, `seed/`  | Versioned SQL schema; demo data for local runs and tests               | —                          |

Business rules in `domain/` are pure and unit-tested without a database. The moving parts sit behind boundaries, so they can be replaced without touching the rules or the use cases:

- **Email:** the `EmailProvider` port. Today a simulated sender; a real provider is a new adapter.
- **Data:** the use cases call the typed functions in `persistence/`, never SQL directly. Today they are explicit PostgreSQL; moving to an ORM or a query builder means rewriting that folder only. The `Database` port wraps the driver (queries, transactions, error translation).

Tests deliberately use a real PostgreSQL instead of a fake database: the races and conditional updates they check only exist in the real engine.

## Main flows

1. **Create**: one DB transaction. Validate, reserve stock (conditional `UPDATE`), consume the coupon, insert the order (with its unique idempotency key) and its items. Any failure rolls all of it back.
2. **Pay success**: one transaction. Mark paid (only from `open` with `pending`/`failed`), increment the completed count, insert the outbox row.
3. **Email**: the worker claims due outbox rows with `FOR UPDATE SKIP LOCKED`, sends them through the port, and marks them sent or schedules a retry with backoff. Payment never changes.
4. **Expiry**: the worker scans unpaid orders past `expiresAt`. Each order expires in its own transaction, and only if the conditional update wins. Stock and coupon are released once.
5. **Refund**: full refund on the API (synchronous simulation). Stock is restored in the same transaction.

Statuses: payment `pending` → `failed` (retryable) → `paid` | `expired` | `refunded`; order follows (`open` / `completed` / `cancelled`). UI actions come from the API (`availableActions`).

## Production readiness

**Must before production**

- Real auth (drop public email lookup; owner-scoped APIs)
- Real PSP with hosted/tokenized checkout and signed, idempotent webhooks via the load balancer
- Real ESP behind the `EmailProvider` adapter; alert on outbox rows in `failed`
- CDN + load balancer
- Container platform with N API and N job-process instances (row locks keep them safe)
- Managed PostgreSQL with backups and PITR
- Secret manager
- Metrics / alerts, including outbox backlog and failed rows
- Rate limits
- `npm audit` in CI (currently 0 vulnerabilities)
- Catalogue/customer writes via owning module APIs/events

**Nice later**

- Refund confirmation email
- Formal a11y pass
- Browser E2E

Tech choices and limitations: [decisions.md](decisions.md).
