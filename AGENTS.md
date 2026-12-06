# AGENTS.md

## Project Overview

Solution to the Fena Full-Stack Engineering Assessment: the **Orders module** of an existing e-commerce project (Node.js, TypeScript, React). Customers and products already exist; this project adds order creation, payment simulation with automatic expiry, confirmation emails, full refunds and order management.

The assessment evaluates how a feature is carried from business requirements to a production-ready design, how decisions are made and explained, and how AI is used while keeping ownership. It does not evaluate how much code AI wrote.

Source of truth for scope: `docs/requirements.md`. Source of truth for choices: `docs/decisions.md`.

## Engineering Principles

- **No over-engineering.** A simple, well-justified solution beats a complex one. Do not add abstractions, layers, patterns, libraries or configuration without a concrete current need.
- **Easy to maintain** and reliable first. Small, localized changes; follow the existing structure.
- **One topic at a time.** Discuss a single decision per cycle: state the topic, explain it, collect the decision, record it, then move on. Keep the queue in `docs/ignore/fases-e-sprints.md` ("Fila de alinhamento") so no point is forgotten, and add every new point the user or the assistant raises to it instead of discussing it right away. At the end of each cycle, state the current sprint and **list every pending decision cycle** still open in that sprint (not only the count); when none remain, say so explicitly so implementation can start or continue.
- **Ask before running any terminal command.** Tell the user what the command is and what it does, and run it only after the user agrees (reading files with the editor tools does not need this). A reply that is only **`1`** means **yes** (agree / proceed), same as “s” / “sim”.
- **Minimise the evaluator's manual steps.** Running the project from a clean clone should need as few steps as possible; add a manual step only when it is really necessary.
- **Decide with the user.** Do not silently pick a business assumption (`A-xx`) or technical decision (`D-xx`). Present the realistic options, a recommendation and the trade-offs; implement only after the decision is recorded in `docs/decisions.md` with its reason.
- **Make limitations explicit.** Whatever is simulated, simplified or left out must be written down.
- **Design for production, run locally.** Multiple instances, background work independent of API requests, concurrent customers, restarts and temporary failures must be considered in every design.

## Testing

- Business rules (pricing, VAT, coupons, status transitions, expiry) are developed Red/Green: one commit with the failing test (`test:`), one with the minimal implementation (`feat:`/`fix:`). Remind the user before each Red and Green commit.
- Other code gets tests alongside it. Prefer a real database over mocking internals; replace only true external boundaries (email provider, clock).
- Choose scenarios for the risks that matter (money, concurrency, failures), not for coverage numbers.

## Workflow

- One branch per sprint, Pull Request to `main`, merge commit (no squash).
- Before the Pull Request: run lint, typecheck and the full tests; update `docs/requirements.md` statuses and `docs/decisions.md`; review `docs/ignore/todo.md`; add notable AI interactions to `docs/ai-usage.md`.
- Private planning lives in `docs/ignore/` (git-ignored): `fases-e-sprints.md`, `todo.md` and `dependencias.md`.
- Every dependency or tool is recorded in `docs/ignore/dependencias.md` (name, version, plain-language purpose, originating decision) when it is installed. No dependency is added without a concrete, current need.

## Language and Documentation

- Code, commits, shareable docs and `docs/decisions.md` in English. Files in `docs/ignore/` in Portuguese.
- The assessment asks for concise documentation. The docs in this repo are working material; before delivery they are condensed (see D-01, "Delivery rule").
- Documentation stays practical and concise. Do not document what the code already says; document decisions, assumptions and limitations.
- The architecture diagram uses a text format that renders on GitHub (see `D-23`).

## AI Usage Log

Record representative interactions in `docs/ai-usage.md` with a type (correction, question/research, decision, generation), the stage, what happened and what the user verified or changed. Highlight the assistant's mistakes the user caught and the questions the user asked to understand or research a topic. At the end of each sprint, propose one or two entries. Never include secrets or personal data (real emails, names, captures).
