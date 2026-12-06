# Requirements Traceability

Every point of the _Fena — Full-Stack Engineering Assessment_ mapped to the
decision(s) that resolve it and the sprint that delivers it.

- **Source:** assessment PDF (section numbers in parentheses).
- **⚠** = incomplete or ambiguous on purpose; resolved by an assumption (`A-xx`)
  or a technical decision (`D-xx`) recorded in [decisions.md](decisions.md).
- **Status:** `todo` · `wip` · `done`. Updated at the end of each sprint.

## Guidelines (§3, §5)

| ID     | Requirement                                                                                               | Ref        | Sprint | Status |
| ------ | --------------------------------------------------------------------------------------------------------- | ---------- | ------ | ------ |
| G-01   | Application runs locally                                                                                  | D-21       | S1     | wip    |
| G-02   | No deployment, hosting or cloud provisioning required                                                     | —          | —      | n/a    |
| G-03   | No real third-party integrations                                                                          | D-11, D-12 | S3–S4  | todo   |
| G-04 ⚠ | Visual design is not a priority; functionality, usability and consistency across devices and screen sizes | D-17       | S5     | todo   |
| G-05   | Provided data structures may be modified or extended                                                      | A-19       | S1     | done   |
| G-06   | Document assumptions for unclear requirements                                                             | A-xx       | S7     | todo   |
| G-07   | Prefer reliable and maintainable over complex                                                             | D-04       | all    | todo   |
| G-08   | Identify limitations, prioritise, explain decisions                                                       | A-21       | S6–S7  | todo   |

## Infrastructure and architecture (§5)

| ID     | Requirement                                                                              | Ref              | Sprint | Status |
| ------ | ---------------------------------------------------------------------------------------- | ---------------- | ------ | ------ |
| I-01 ⚠ | May run on multiple instances                                                            | D-08, D-10, D-14 | S3     | todo   |
| I-02 ⚠ | Different parts have different workloads/responsibilities                                | D-08             | S1     | wip    |
| I-03   | Some operations run independently of API requests                                        | D-08, D-09, D-10 | S3     | todo   |
| I-04 ⚠ | Many customers interact simultaneously                                                   | D-14             | S2     | wip    |
| I-05 ⚠ | Restarts and temporary component failures happen                                         | D-09, D-11       | S3–S4  | todo   |
| I-06 ⚠ | Workloads may grow                                                                       | D-23             | S1, S7 | todo   |
| I-07   | Identify infrastructure components and their responsibilities                            | D-23             | S1, S7 | todo   |
| I-08   | Queues/schedulers/workers implemented or simulated, with intended behaviour demonstrated | D-09, D-10       | S3–S4  | todo   |
| I-09   | Simple, well-justified solution over a complex one                                       | D-04             | all    | todo   |

## Project background (§6)

| ID     | Requirement                                                                                                                                  | Ref                    | Sprint | Status |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------ | ------ |
| B-01   | Implement the **Orders** module of an existing e-commerce project                                                                            | D-05                   | S1     | wip    |
| B-02 ⚠ | Customers and products are "provided as initial data" (not included in the PDF) used to seed the DB                                          | A-20                   | S1     | done   |
| B-03 ⚠ | Data structures reflect existing business rules and must be taken into account                                                               | A-03, A-05, A-07, A-13 | S1–S3  | wip    |
| B-04   | Out of scope: registration, authentication, access management, customer and product management                                               | A-01, A-21             | —      | n/a    |
| B-05 ⚠ | Customer: `id, name, email, deliveryCountry (GB/IE), orderCurrency (GBP/EUR), completedOrdersCount, abandonedOrdersCount, discountCoupons[]` | A-03, A-13             | S1–S3  | wip    |
| B-06 ⚠ | Coupon: `code, expired, discountPercentage, category (furniture/electronics/null)`                                                           | A-07, A-08             | S2     | done   |
| B-07 ⚠ | Product: `id, name, shortDescription, inStock, allowSellingWhenOutOfStock, category, priceList`                                              | A-05, A-06             | S1–S2  | done   |
| B-08 ⚠ | PriceList: optional `gbpMinor` / `eurMinor`, minor units, excluding VAT                                                                      | A-05, A-09             | S1–S2  | done   |

## Order creation (§7.1)

| ID     | Requirement                                                                        | Ref        | Sprint | Status |
| ------ | ---------------------------------------------------------------------------------- | ---------- | ------ | ------ |
| O-01 ⚠ | Browse products; create an order with one or more products in different quantities | A-02, A-09 | S1–S2  | done   |
| O-02   | Email address is mandatory when creating an order                                  | A-01       | S2     | done   |
| O-03   | Unknown email → order cannot be created                                            | A-01       | S2     | done   |
| O-04 ⚠ | Apply an eligible discount coupon                                                  | A-07, A-08 | S2     | done   |
| O-05 ⚠ | Orders supported in the UK and Ireland                                             | A-03, A-21 | S2     | done   |
| O-06 ⚠ | All products carry the standard VAT rate of the delivery country                   | A-04, A-09 | S2     | done   |
| O-07 ⚠ | Review order details: products, quantities, discounts, taxes, total payable        | A-18       | S2     | done   |

## Order payments (§7.2)

| ID     | Requirement                                                    | Ref              | Sprint | Status |
| ------ | -------------------------------------------------------------- | ---------------- | ------ | ------ |
| P-01 ⚠ | Simulate successful and unsuccessful payment attempts          | A-10, A-11, D-12 | S3     | todo   |
| P-02 ⚠ | Unpaid 10 minutes after creation → payment status `expired`    | A-12, D-10       | S3     | todo   |
| P-03   | Expiration independent of customer activity or an open browser | D-08, D-10       | S3     | todo   |
| P-04   | No real payment processing or provider                         | D-12             | S3     | todo   |

## Order confirmation (§7.3)

| ID     | Requirement                                                              | Ref        | Sprint | Status |
| ------ | ------------------------------------------------------------------------ | ---------- | ------ | ------ |
| E-01 ⚠ | After a successful payment, send a confirmation email with order details | A-14       | S4     | todo   |
| E-02   | Email processing must not delay payment completion                       | D-11       | S4     | todo   |
| E-03   | Email delivery failure must not affect payment or order status           | D-11       | S4     | todo   |
| E-04 ⚠ | Temporary email failures handled without losing notifications            | A-15, D-11 | S4     | todo   |
| E-05   | Email delivery may be simulated locally                                  | D-11       | S4     | todo   |

## Refunds (§7.4)

| ID     | Requirement                                                     | Ref  | Sprint | Status |
| ------ | --------------------------------------------------------------- | ---- | ------ | ------ |
| F-01 ⚠ | Customer can request a full refund of a successfully paid order | A-16 | S4     | todo   |
| F-02   | Refund processing simulated locally                             | D-13 | S4     | todo   |
| F-03   | Partial refunds out of scope                                    | A-21 | —      | n/a    |

## Order management (§7.5)

| ID     | Requirement                             | Ref        | Sprint | Status |
| ------ | --------------------------------------- | ---------- | ------ | ------ |
| M-01 ⚠ | List previously created orders          | A-17       | S5     | todo   |
| M-02   | View individual order details           | A-18       | S2, S5 | wip    |
| M-03 ⚠ | View current order and payment statuses | A-10, D-18 | S3, S5 | wip    |
| M-04 ⚠ | Perform available order-related actions | A-10, A-16 | S3–S5  | todo   |
| M-05   | UI and flows freely organised           | D-17       | S5     | todo   |

## Deliverables (§8)

| ID    | Deliverable                                                                                          | Ref        | Sprint  | Status |
| ----- | ---------------------------------------------------------------------------------------------------- | ---------- | ------- | ------ |
| DL-01 | Source code on GitHub                                                                                | D-02       | S7      | todo   |
| DL-02 | Setup instructions (dependencies, initial data)                                                      | D-21       | S1, S7  | wip    |
| DL-03 | High-level production architecture diagram: components, infrastructure, responsibilities, data flows | D-23       | S1, S7  | wip    |
| DL-04 | Which components are implemented, simulated, or must be introduced for production                    | D-23       | S7      | todo   |
| DL-05 | Technical decisions, technology reasons, business assumptions, known limitations                     | D-xx, A-xx | S7      | todo   |
| DL-06 | Automated tests on the most important scenarios, with the testing approach explained                 | D-19       | S2–S6   | wip    |
| DL-07 | Production readiness (what is needed to operate for real)                                            | D-24       | S7      | todo   |
| DL-08 | AI-assisted development summary with representative examples                                         | D-25       | all, S7 | todo   |
| DL-09 | Documentation practical and concise                                                                  | D-01       | S7      | todo   |

## AI usage expectations (§4)

| ID    | Expectation                                                                                                            | Ref  | Sprint |
| ----- | ---------------------------------------------------------------------------------------------------------------------- | ---- | ------ |
| AI-01 | Understand, review and be able to explain everything AI produced                                                       | D-25 | all    |
| AI-02 | Describe how AI supported the process, with representative examples                                                    | D-25 | all    |
| AI-03 | Show AI use in: requirements analysis/planning, research, implementation, review/validation, finding and fixing issues | D-25 | all    |
| AI-04 | No sensitive or unrelated personal data in shared conversations                                                        | D-25 | S7     |
