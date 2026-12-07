# Architecture

> Final for delivery (S7). Production readiness section follows D-24.

High-level view of the **production** architecture the solution is designed
for. The local implementation covers part of it; the table below says which
parts are implemented, simulated or still to be introduced.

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

Green: implemented. Yellow: simulated locally. Grey dashed: to be introduced
for production.

## Components and responsibilities

| Component                         | Responsibility                                                                                                         | Status                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| React SPA                         | Customer interface: catalogue, cart, checkout, order page, "My orders"                                                 | Implemented                                                                  |
| CDN / static hosting              | Serves the SPA                                                                                                         | To introduce                                                                 |
| Load balancer                     | Spreads requests across API instances                                                                                  | To introduce                                                                 |
| API                               | Pricing, validation, order creation, payment and refund transitions; stateless                                         | Implemented                                                                  |
| Worker                            | Payment expiry scan and outbox email dispatch; independent of API requests (refund is synchronous on the API, D-13)  | Implemented                                                                  |
| PostgreSQL                        | Source of truth: orders, payments, outbox, customers, products                                                         | Implemented in Docker; managed service with backups and replica to introduce |
| Outbox                            | A message written in the same transaction as the payment, so a confirmation email exists exactly when the payment does | Implemented                                                                  |
| Managed queue + dead-letter queue | Delivers outbox messages with retries; keeps permanent failures                                                        | Simulated: the worker reads the outbox directly                              |
| Scheduler                         | Triggers the expiry job                                                                                                | Simulated: an interval inside the worker                                     |
| Payment provider                  | Charges the customer and notifies the API by webhook                                                                   | Simulated: endpoints that simulate success or failure                        |
| Email provider                    | Delivers emails                                                                                                        | Simulated: fake provider with configurable failure                           |
| Auth service                      | Tells the API who the customer is                                                                                      | Simulated: `X-Customer-Email` header                                         |
| Logs, metrics, alerts             | Operating the system                                                                                                   | Structured logs, health check and `X-Request-Id` implemented (D-22); metrics/alerts/APM to introduce |

## Main flows

1. **Create order (synchronous):** browser, API, database; one transaction validates, reserves stock and stores the order with its price snapshot.
2. **Payment succeeds:** in one transaction the order becomes paid and an email message is written to the outbox.
3. **Confirmation email (asynchronous):** the worker reads the outbox and sends the email; temporary failures are retried with growing delays; the payment is never affected.
4. **Expiry (scheduled):** every few seconds the worker expires pending orders past 10 minutes with a conditional update, so only one instance succeeds and stock is released once.
5. **Refund:** a paid order is refunded once, in full, on the API (synchronous simulation); stock restored in the same transaction.

Decisions behind this design: [decisions.md](decisions.md) (D-07a, D-08, D-09, D-23).

## Domain (Orders)

Short glossary and state machines for the Orders module (decided in S2). Details and reasons live in [decisions.md](decisions.md).

### Glossary

| Term | Meaning |
| ---- | ------- |
| Minor unit | Integer pence/cent; all money stored and calculated as integers (A-22, D-15). |
| Snapshot | Prices, VAT rate, discount and line totals stored on the order at creation; later catalogue changes do not rewrite them (A-18). |
| Preview | Read-only quote (`POST /orders/preview`): same pricing as create, no stock reservation (A-06). |
| Reserve | Decrement `Product.inStock` in the create transaction; release on expiry or full refund (A-06). |
| `usedAt` | Timestamp on a coupon when it is consumed by an order; distinct from calendar `expired` (A-07). |
| `availableActions` | Actions the UI may offer for the current statuses; computed only on the server (A-10). |

### Money (A-04, A-08, D-15)

1. Line net = unit price × quantity (excl. VAT).
2. Coupon % applies only to matching-category lines (`null` category = all lines).
3. VAT (GB 20%, IE 23%) applies to the amount after discount.
4. After each percentage, round per line to the nearest minor unit (half up).
5. Order totals are sums of the per-line figures.

### Status machines (A-10)

```mermaid
stateDiagram-v2
  [*] --> pending: create
  pending --> failed: pay failure
  failed --> pending: retry (same window)
  pending --> paid: pay success
  failed --> paid: pay success
  pending --> expired: worker after expiresAt
  failed --> expired: worker after expiresAt
  paid --> refunded: full refund
```

`paymentStatus`: `pending` | `failed` | `paid` | `expired` | `refunded`.

`orderStatus` follows payment: `open` while `pending`/`failed`; `completed` when `paid`; `cancelled` when `expired` or `refunded`.

| paymentStatus | orderStatus | availableActions |
| ------------- | ----------- | ---------------- |
| pending / failed | open | `pay_success`, `pay_failure` |
| paid | completed | `request_refund` |
| expired / refunded | cancelled | _(none)_ |

## Production readiness (D-24)

What remains before this design can run for real customers. Local and assessment scope stay as above.

### Must before production

- **Authentication:** real session or token; remove the public email lookup; scope list/detail/pay/refund to the authenticated owner only (A-01 limitation goes away).
- **Payments:** real payment service provider; async confirmation via webhooks with idempotent handling (replace simulated `POST …/pay`).
- **Email:** real ESP; keep the transactional outbox as source of truth and **relay** to a managed queue with a dead-letter queue (replace in-process poll + fake provider).
- **Infrastructure:** CDN for the SPA; load balancer in front of N API instances; separately scaled workers; managed PostgreSQL with backups (and ideally a replica).
- **Operations:** metrics and alerts on top of structured logs; rate limiting on public endpoints; dependency/`npm audit` checks in CI.
- **Module boundaries:** stock and customer counters updated through the owning module’s API or events, not direct cross-table writes from Orders (A-19).

### Nice later

- Refund confirmation email (not required by the assessment; A-14).
- Formal accessibility review and a browser end-to-end suite (D-19 keeps these out of the automated set).
