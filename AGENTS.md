# AGENTS.md

Fena Orders assessment (Node/TS/React). **Not** an evaluation deliverable —
conventions for the coding agent only.

- No over-engineering; small localized changes; design for multi-instance locally.
- Decide with the user; do not invent `A-xx`/`D-xx`. Public summary:
  `docs/decisions.md`. Private detail: `docs/ignore/`.
- Shared docs stay minimal (§8 only): `README.md`, `docs/architecture.md`,
  `docs/decisions.md`, `docs/ai-usage.md`.
- Code/commits/shareable docs in English; `docs/ignore/` in Portuguese.
- Business-rule TDD (Red/Green) for pricing/VAT/coupons/status/expiry; remind
  before those commits. Prefer real DB in tests; mock only email/clock.
- Record notable AI interactions in `docs/ai-usage.md` (no secrets).

Full historical agent rules: `docs/ignore/AGENTS-full.md`.
