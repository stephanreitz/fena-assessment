# Architecture

Production-oriented view (§8.3 / §8.4 / §8.6). The Mermaid diagram shows
components, infrastructure, short responsibilities and main data flows. The
**Components** table briefly states what is **implemented**, **simulated**, or
**to introduce** before production. **Production readiness** lists must / nice
later.

**Status colours (same meaning in Mermaid and if you redraw in draw.io):**

| Colour in the diagram | Meaning |
| --------------------- | ------- |
| Green | **Implemented** locally (runs in this repo today) |
| Yellow / amber | **Simulated** (behaviour exists; real vendor/service not wired) |
| Grey, dashed border | **To introduce** before production |

The legend box inside the Mermaid chart uses those three styles. If you convert
the chart to draw.io (or export an image), keep the same three colours so the
status story stays visible without relying on GitHub’s Mermaid renderer.

Local demo differs on purpose: pay/refund are simulated on the API (D-12); there
is no real PSP checkout or signed webhooks yet.

```mermaid
flowchart LR
  subgraph legend [Status legend]
    LImpl["Implemented"]
    LSim["Simulated"]
    LTodo["To introduce"]
  end

  Browser["Browser<br/>React SPA<br/>catalogue, cart, checkout, orders"]
  CDN["CDN / static hosting"]
  LB["Load balancer"]
  Runtime["Container platform<br/>autoscaling API + Worker"]
  API["API<br/>pricing, create order,<br/>pay/refund transitions"]
  Worker["Worker<br/>expiry scan + outbox dispatch"]
  DB[("PostgreSQL<br/>orders, outbox,<br/>customers, products")]
  Backup["Backup storage<br/>automated / PITR"]
  Queue["Managed queue<br/>+ dead-letter queue"]
  Sched["Scheduler<br/>trigger expiry jobs"]
  Pay["Payment provider"]
  Mail["Email provider"]
  Auth["Auth service<br/>customer identity"]
  Secrets["Secret manager"]
  Obs["Logs, metrics, alerts"]

  Browser -->|static assets| CDN
  Browser -->|HTTPS /api| LB --> API
  Browser -->|"hosted checkout / card tokenization"| Pay
  API -->|session / token| Auth
  API -->|"order transaction + outbox"| DB
  API -->|pay intent / refund| Pay
  Pay -.->|"webhook signed, idempotent"| LB
  Sched -->|trigger expiry| Worker
  Worker -->|"expire orders, read outbox"| DB
  Worker -->|publish messages| Queue
  Queue -.->|"consume, retry"| Worker
  Worker -->|send confirmation| Mail
  API -.-> Obs
  Worker -.-> Obs
  API -.-> Secrets
  Worker -.-> Secrets
  Runtime -.-> API
  Runtime -.-> Worker
  DB -.->|"automated backups"| Backup

  classDef impl fill:#d1fae5,stroke:#059669,color:#064e3b
  classDef sim fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef todo fill:#f3f4f6,stroke:#6b7280,color:#374151,stroke-dasharray:4 3
  class Browser,API,Worker,DB,LImpl impl
  class Queue,Sched,Pay,Mail,Auth,LSim sim
  class CDN,LB,Obs,Secrets,Runtime,Backup,LTodo todo
```

Solid arrows: request/response (HTTP). Dotted arrows: async or side paths
(webhooks, queue consume, observability, secrets, backups).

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
| CDN / LB                  | Static hosting and HTTPS entry                            | To introduce                                                      |
| Container platform        | Run and autoscale API + Worker                            | To introduce (local processes today)                              |
| Secret manager            | DB URLs, API keys, PSP/ESP credentials                    | To introduce                                                      |
| Backup / PITR             | Managed PostgreSQL backups                                | To introduce                                                      |
| Metrics / alerts          | Ops beyond structured logs                                | To introduce (`/health` + `X-Request-Id` + logs exist)            |

## Main flows

1. **Create** — one DB transaction: validate, reserve stock, store price snapshot.
2. **Pay success** — mark paid + write outbox row in the same transaction.
3. **Email** — worker sends from outbox; retries do not undo payment.
4. **Expiry** — worker conditionally expires pending orders past 10 minutes; stock/coupon released once.
5. **Refund** — full refund once on the API (sync simulation); stock restored.

Statuses: payment `pending` → `failed` (retryable) → `paid` | `expired` | `refunded`; order follows (`open` / `completed` / `cancelled`). UI actions come from the API (`availableActions`).

## Production readiness

**Must before production**

- Real auth (drop public email lookup; owner-scoped APIs)
- Real PSP + hosted/tokenized checkout + idempotent webhooks via LB
- Real ESP with outbox → managed queue + DLQ
- CDN + load balancer
- Container platform with N API/worker instances
- Managed PostgreSQL with backups
- Secret manager
- Metrics / alerts
- Rate limits
- `npm audit` in CI
- Catalogue/customer writes via owning module APIs/events

**Nice later**

- Refund confirmation email
- Formal a11y pass
- Browser E2E

Tech choices and limitations: [decisions.md](decisions.md).
