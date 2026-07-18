# Docs

Architecture designs and reference material for Your Say News.

- **Architecture** — system diagrams, domain boundaries, data-flow, and the anonymisation
  approach (how we report sentiment by characteristic without exposing PII) live here.
  - [`service-map.md`](./service-map.md) — the three-service architecture and why.
  - [`vote-aggregation.md`](./vote-aggregation.md) — the privacy aggregation contract (the PII boundary + `k`-anonymity lever).
  - [`feed-ranking.md`](./feed-ranking.md) — the swappable `FeedRanker` contract.
- **[`product/`](./product)** — product vision and system-level design documents.
  - [`pepper-perspective-system.md`](./product/pepper-perspective-system.md) — the Pepper AI assistant and the Perspective system: product goals, privacy constraints, success measures, and what the system must never become.
- **[`features/`](./features)** — per-feature specifications covering user flows, API contracts, acceptance criteria, and trust requirements.
  - [`pepper-story-studio.md`](./features/pepper-story-studio.md) — Story Studio creator workflow, Pepper integration, Phase 1A states, Phase 1B publish requirements.
- **[`plans/`](./plans)** — individual feature implementation plans written before building.
  - Note: some sections of `plans/stage7-unbiased-post-agent.md` have been superseded by `features/pepper-story-studio.md` and ADR-023. See the notice at the top of that file.
- **[`test-accounts.md`](./test-accounts.md)** — seeded Keycloak/DB login accounts for dev.

## Conventions

- One document per topic, named in kebab-case (e.g. `vote-aggregation.md`).
- Prefer plain-text and markdown tables over diagram tools where the content can be expressed clearly without them.
