# Architecture

Production-oriented view (§8.3 / §8.4 / §8.6). Green = implemented locally;
yellow = simulated; grey dashed = introduce for production.

```mermaid
flowchart LR
  Browser["Browser<br/>React SPA"]
  CDN["CDN / static hosting"]
  LB["Load balancer"]
  API["API<br/>N stateless instances"]
  Worker["Worker<br/>N instances: jobs"]
  DB[("PostgreSQL<br/>orders, outbox,<br/>customers, products")]
  Queue["Managed queue<br/>+ dead-letter queue"]
  Sched["Scheduler"]
  Pay["Payment provider"]
  Mail["Email provider"]
  Auth["Auth service<br/>(existing system)"]
  Obs["Logs, metrics, alerts"]

  Browser -->|static assets| CDN
  Browser -->|HTTPS /api| LB --> API
  API -->|session / token| Auth
  API -->|"order transaction<br/>+ outbox message"| DB
  API -->|pay / refund| Pay
  Pay -->|webhook| API
  Sched -->|trigger expiry| Worker
  Worker -->|"expire orders,<br/>read outbox"| DB
  Worker -->|publish messages| Queue
  Queue -->|"consume, retry"| Worker
  Worker -->|send confirmation| Mail
  API -.-> Obs
  Worker -.-> Obs

  classDef impl fill:#d1fae5,stroke:#059669,color:#064e3b
  classDef sim fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef todo fill:#f3f4f6,stroke:#6b7280,color:#374151,stroke-dasharray:4 3
  class Browser,API,Worker,DB impl
  class Queue,Sched,Pay,Mail,Auth sim
  class CDN,LB,Obs todo
```

## Components

| Component                 | Responsibility                                            | Status                                                            |
| ------------------------- | --------------------------------------------------------- | ----------------------------------------------------------------- |
| React SPA                 | Catalogue, cart, checkout, order page, My orders          | Implemented                                                       |
| API                       | Pricing, create, pay/refund transitions; stateless        | Implemented                                                       |
| Worker                    | Expiry scan + outbox email dispatch (independent of HTTP) | Implemented                                                       |
| PostgreSQL                | Orders, payments, outbox, customers, products             | Implemented (Docker); managed DB + backups to introduce           |
| Outbox                    | Email intent in the same transaction as payment           | Implemented                                                       |
| Queue + DLQ               | Deliver outbox with retries                               | Simulated: worker polls outbox                                    |
| Scheduler                 | Trigger expiry                                            | Simulated: worker interval                                        |
| Payment provider          | Charge + notify                                           | Simulated: success/fail API endpoints                             |
| Email provider            | Send mail                                                 | Simulated: fake provider + `EMAIL_FAIL_TIMES`                     |
| Auth                      | Who the customer is                                       | Simulated: `X-Customer-Email`                                     |
| CDN / LB / metrics-alerts | Hosting and ops                                           | To introduce (structured logs + `/health` + `X-Request-Id` exist) |

## Main flows

1. **Create** — one DB transaction: validate, reserve stock, store price snapshot.
2. **Pay success** — mark paid + write outbox row in the same transaction.
3. **Email** — worker sends from outbox; retries do not undo payment.
4. **Expiry** — worker conditionally expires pending orders past 10 minutes; stock/coupon released once.
5. **Refund** — full refund once on the API (sync simulation); stock restored.

Statuses: payment `pending` → `failed` (retryable) → `paid` | `expired` | `refunded`; order follows (`open` / `completed` / `cancelled`). UI actions come from the API (`availableActions`).

## Production readiness

**Must before production:** real auth (drop public email lookup; owner-scoped APIs); real PSP + idempotent webhooks; real ESP with outbox → managed queue + DLQ; CDN + load balancer; N API/worker instances; managed PostgreSQL with backups; metrics/alerts; rate limits; `npm audit` in CI; catalogue/customer writes via owning module APIs/events.

**Nice later:** refund confirmation email; formal a11y pass; browser E2E.

Tech choices and limitations: [decisions.md](decisions.md).
