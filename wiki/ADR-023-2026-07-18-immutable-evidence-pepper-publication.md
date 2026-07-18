# ADR-023 — Immutable Evidence Pack for Pepper Publication

**Date:** 2026-07-18
**Status:** Proposed (Phase 1B prerequisite)

---

## Situation

Phase 1A (complete on `feature/pepper-story-studio-review-v1`) produces generation jobs with a
validated draft. The next phase adds a publish endpoint. When a creator publishes a Pepper-assisted
post, the evidence that was reviewed — claims, source URLs, provenance metadata — must be preserved
so readers and the product can inspect and measure it later.

The decision is how and where to persist that evidence.

Two additional fields are not currently stored on `agent_generation_job`: `provider` (e.g.
`"xai-grok"`) and `prompt_version` (e.g. `"unbiased-post-v1"`). Both must be added to
`GenerationResult` and persisted on the job as a prerequisite before Phase 1B is built, so they
can be copied to the Evidence Pack from the authoritative job record rather than re-derived from
current configuration.

---

## Options considered

### Option 1 — Discard

Evidence is not persisted after publish. Only the post content (title, body, support question)
remains. The connection to Pepper's research is lost immediately.

**Rejected.** Contradicts the product goal of source-linked, human-reviewed evidence visible to
readers. Provides no audit trail. The creator's review acknowledgement becomes unverifiable.

### Option 2 — Job-only

The `agent_generation_job` record is kept indefinitely. Consumers query it via the published post's
`published_post_id → job_id` back-reference.

**Rejected.** Job records are operational. Their schema evolves with the agent domain, and they may
be archived or purged for operational hygiene. Tying reader-facing evidence to an operational table
creates a lifecycle coupling that is hard to sever later. A job record also does not provide a
stable, versioned snapshot; if the job schema changes, old readers break.

### Option 3 — Flattened source rows only

A `post_source` table stores individual source URLs with claim section and order, but not the
complete draft JSON, image brief or provenance fields.

**Partially useful but insufficient.** Individual source rows support Reader Evidence View (source
cards on posts) but do not capture the full reviewed structure — no claim text, no image guidance,
no provider/model/prompt provenance. Correctness checks and future Evidence Effect measurement
cannot reconstruct what the creator actually reviewed. This option can be provided as a normalised
read model derived from the Evidence Pack, not as a replacement for it.

### Option 4 — Complete immutable Evidence Pack (selected)

A dedicated `post_evidence_pack` table preserves the complete, reviewed draft structure together
with all provenance fields, independent of the job record.

---

## Decision

**Option 4.** Persist a complete, immutable Evidence Pack in `post_evidence_pack` at publish time.

---

## Schema — `post_evidence_pack`

```sql
CREATE TABLE post_evidence_pack (
    id                   UUID        NOT NULL PRIMARY KEY,
    post_id              UUID        NOT NULL,   -- references the published post
    originating_job_id   UUID        NOT NULL,   -- provenance only — no hard FK (see below)
    schema_version       VARCHAR     NOT NULL,   -- allows future readers to handle old packs
    draft_json           JSONB       NOT NULL,   -- complete reviewed draft snapshot
    provider             VARCHAR     NOT NULL,   -- e.g. "xai-grok"
    model                VARCHAR     NOT NULL,   -- e.g. "grok-4.3"
    provider_response_id VARCHAR     NOT NULL,   -- provider's own response identifier
    prompt_version       VARCHAR     NOT NULL,   -- e.g. "unbiased-post-v1"
    human_reviewed_at    TIMESTAMPTZ NOT NULL,   -- recorded at publish time
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT uq_pep_post_id           UNIQUE (post_id),
    CONSTRAINT uq_pep_originating_job   UNIQUE (originating_job_id)
);
```

**`originating_job_id` is stored for provenance without a hard database foreign key.** A hard FK
to `agent_generation_job` would prevent operational job deletion after publication. The Evidence
Pack must outlive the job; the constraint is logical, not structural.

**Both uniqueness constraints enforce idempotency at the database level.** A repeated publish call
for the same job cannot insert a second row, regardless of client behaviour.

---

## Publish lifecycle

`POST /agent/jobs/{jobId}/publish` state-dependent behaviour:

| Job status | Behaviour |
|---|---|
| `DRAFT_READY` | Execute the publication transaction |
| `PUBLISHED` with an existing `publishedPostId` | Return the existing post and its Evidence Pack — no new rows inserted |
| `PENDING`, `RESEARCHING`, or `FAILED` | Reject with an appropriate error |

The publication transaction:

1. Verifies authenticated ownership.
2. Loads the server's own stored and validated draft from the job record. Does not accept
   frontend-submitted reconstructed draft text.
3. Receives only minimal user-owned inputs: confirmed media references and the human review
   acknowledgement.
4. Rejects any job whose model identifier starts with `pepper-dev-fixture-`.
5. Records `human_reviewed_at`.
6. Creates the post through the public `PostService` contract.
7. Inserts the `post_evidence_pack` row, copying `provider`, `model`, `provider_response_id` and
   `prompt_version` from the job record.
8. Marks the job `PUBLISHED` and sets `published_post_id`.

Steps 7 and 8 are atomic.

---

## Immutability and corrections

The original Evidence Pack snapshot is never silently rewritten. Any correction, legal removal or
unsafe-link handling uses an append-only revision record or tombstone carrying an audit reason and
timestamp. The original snapshot remains accessible with its revision history.

---

## Fixture model rejection

The server rejects publish attempts for jobs produced by fixture model identifiers
(`pepper-dev-fixture-*`) at step 4 above, regardless of client behaviour. Client-side warnings
are insufficient.

---

## Consequences and follow-up

- Phase 1B Liquibase migration must add `post_evidence_pack`, its uniqueness constraints, and the
  two new columns (`provider`, `prompt_version`) on `agent_generation_job`.
- `GenerationResult` must be extended with `provider` and `prompt_version` before Phase 1B begins.
- `GrokUnbiasedPostGenerator` must populate `provider` (`"xai-grok"`) and `prompt_version` (from
  `GrokPromptFactory.PROMPT_VERSION`) in its `GenerationResult`.
- `MockUnbiasedPostGenerator` must populate both fields with fixture-appropriate values.
- Reader Evidence View reads from `post_evidence_pack` or a normalised read model derived from
  `draft_json` if query requirements justify one. Either way, `post_evidence_pack` is the
  canonical source.
- The `post_source` table from the Stage 7 plan is superseded by `post_evidence_pack`. Normalised
  source rows may be derived from `draft_json` at read time if needed for performance.
- Any future change to the Evidence Pack schema, the addition of a new provider, or a change to
  the publish lifecycle requires a new or updated ADR.
