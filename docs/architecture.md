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

  subgraph local ["apps/api: one codebase, two processes"]
    API["API process<br/>Fastify routes, pricing,<br/>create / pay / refund"]
    Worker["Job process (worker)<br/>interval: expire unpaid orders<br/>interval: dispatch outbox emails"]
  end

  DB[("PostgreSQL 17 (Docker)<br/>orders, items, idempotency,<br/>coupons, stock, outbox")]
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
  Worker["Job process instances (N)<br/>expiry + outbox dispatch<br/>row locks keep them safe"]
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

There is no managed queue, dead-letter queue or separate scheduler in either view. PostgreSQL is the queue (the outbox table), and one job process runs the interval jobs. Scaling out means more copies of the same process, which is safe because claims use `FOR UPDATE SKIP LOCKED` and state changes are conditional updates.

## Components

| Component                 | Responsibility                                                                 | Status                                                               |
| ------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| React SPA                 | Catalogue, cart, checkout, order page, My orders                               | Implemented                                                          |
| API process               | Pricing, create, pay/refund transitions; stateless between requests            | Implemented                                                          |
| Job process (worker)      | Interval jobs: expire unpaid orders, dispatch confirmation emails              | Implemented (same codebase, separate process, no separate scheduler) |
| PostgreSQL                | Orders, items, idempotency, coupons, stock, customers, products, outbox        | Implemented (Docker); managed service and backups to introduce       |
| Outbox (PostgreSQL table) | Email intent written in the payment transaction; the queue itself              | Implemented                                                          |
| Payment                   | Pay success/failure and refund endpoints on the API                            | Simulated                                                            |
| Email provider            | `EmailProvider` port; simulated adapter logs the full email                    | Simulated (`EMAIL_FAIL_TIMES` forces failures)                       |
| Identity                  | Who the customer is                                                            | Simulated: `X-Customer-Email`                                        |
| Migrations                | Versioned SQL in `apps/api/migrations`, applied automatically by `npm run dev` | Implemented                                                          |
| CDN / LB                  | Static hosting and HTTPS entry                                                 | To introduce                                                         |
| Container platform        | Run and scale N API and job-process instances                                  | To introduce (local processes today)                                 |
| Secret manager            | DB URLs, PSP/ESP credentials                                                   | To introduce                                                         |
| Backup / PITR             | Managed PostgreSQL backups                                                     | To introduce                                                         |
| Metrics / alerts          | Beyond structured logs and `/health`                                           | To introduce (`/health`, `X-Request-Id` and JSON logs exist)         |

## Code layout (`apps/api/src`)

| Folder / file                         | Holds                                                                  | Depends on                 |
| ------------------------------------- | ---------------------------------------------------------------------- | -------------------------- |
| `domain/`                             | Pure rules: pricing, VAT, coupons, order states, email backoff. No I/O | nothing                    |
| `ports/`                              | What the use cases need: `Database`, `EmailProvider`                   | domain types               |
| `use-cases/`                          | Create, pay, refund, expire, dispatch, list, quote                     | domain, ports, persistence |
| `persistence/`                        | SQL for PostgreSQL, one file per aggregate, plus the migration runner  | ports                      |
| `adapters/`                           | `pg` implementation of `Database`; simulated `EmailProvider`           | ports                      |
| `http/`                               | Fastify app and routes: validation and HTTP mapping                    | use cases                  |
| `server.ts`, `worker.ts`, `cli/db.ts` | Entry points that wire the adapters in                                 | everything                 |

Business rules in `domain/` are pure and unit-tested without a database. The SQL is explicit PostgreSQL in `persistence/`; the `Database` wrapper only runs transactions and translates driver errors. `EmailProvider` is the one real port: the simulated sender is swapped for a real provider without touching the use cases.

## Main flows

1. **Create**: one DB transaction. Validate, reserve stock (conditional `UPDATE`), consume the coupon, insert order, items and idempotency record. Any failure rolls all of it back.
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
