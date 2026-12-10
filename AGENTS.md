# AGENTS.md

Fena Orders assessment (Node/TS/React). **Not** an evaluation deliverable —
conventions for the coding agent only.

- No over-engineering; small localized changes; design for multi-instance locally.
- Decide with the user and record the outcome in `docs/decisions.md`. Code
  comments and shared docs explain the reason in plain words; they never cite
  private notes or decision IDs.
- Shared docs stay minimal (§8 only): `README.md`, `docs/architecture.md`,
  `docs/decisions.md`, `docs/ai-usage.md`.
- Business-rule TDD (Red/Green) for pricing/VAT/coupons/status/expiry; remind
  before those commits. Prefer real DB in tests; mock only email/clock.
- Record notable AI interactions in `docs/ai-usage.md` (no secrets).
