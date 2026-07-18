# Pepper and Perspective — Phased Roadmap

Status key:

- ✅  Complete on feature branch, awaiting review — not merged or released
- 🔵  Proposed — design agreed, not yet built
- ⬜  Future — concept agreed, design and/or ADR needed before implementation

---

## Phase 1A — Research and read-only evidence review ✅

Complete on branch `feature/pepper-story-studio-review-v1`. Not merged or released.

### Backend

- `agent` domain inside `post-service` — durable async generation jobs.
- Job lifecycle: `PENDING` → `RESEARCHING` → `DRAFT_READY` / `FAILED`.
- `GrokUnbiasedPostGenerator` via xAI Responses API with live web search and
  strict structured output behind the `UnbiasedPostGenerator` interface.
- `MockUnbiasedPostGenerator` for local development without an xAI API key.
  Activated via `AGENT_PROVIDER=mock bun run dev`.
- Claim-source validation: every claim URL confirmed present in the
  provider-returned citation set. This confirms traceability; the creator
  assesses source reliability during review.
- `model` and `provider_response_id` persisted on every completed job.
- Provider selected at augmentation time via `@IfBuildProperty`; Grok is the
  default when `agent.provider` is absent.

### Mobile

- Story Studio in `CreatePostScreen`: Manual / Pepper AI mode toggle.
- `PepperCompose`: seven states covering all async job transitions and failure
  recovery paths.
- `PepperDraftReview`: sourced claims, AI disclosure, human review
  acknowledgement checkbox.
- Client-side fixture safety warning rendered when the job's model identifier
  starts with `pepper-dev-fixture-`.
- `useAgentJob` hook with operation token pattern and stale-response protection.

### Not included in Phase 1A

- Publish endpoint or Evidence Pack persistence.
- Post creation with a Pepper-assisted marker via the agent path.
- Editing generated content.
- Visual badge on published Pepper-assisted posts (badge naming is a separate
  product decision; `isUnbiased` is the current implementation field).

---

## Phase 1B — Evidence-preserving publication 🔵

See also: [`docs/features/pepper-story-studio.md`](../features/pepper-story-studio.md)
§ Proposed Phase 1B behaviour, and
[`wiki/ADR-023`](../../wiki/ADR-023-2026-07-18-immutable-evidence-pepper-publication.md).

### Phase 1B prerequisites (backend additions before publish can be built)

`provider` and `prompt_version` are not currently stored on the generation job.
Both must be added as a Phase 1B prerequisite:

- Add `provider` (e.g. `"xai-grok"`) to `GenerationResult`, populated by each
  generator implementation.
- Add `prompt_version` (e.g. `"unbiased-post-v1"`, from
  `GrokPromptFactory.PROMPT_VERSION`) to `GenerationResult`, populated at
  generation time.
- Persist both on `agent_generation_job` so they can be copied to the Evidence
  Pack at publish time — not re-derived from current configuration.

### Backend

`POST /agent/jobs/{jobId}/publish`

State-dependent behaviour:

- **`DRAFT_READY`**: perform the publication transaction (see below).
- **`PUBLISHED` with an existing `publishedPostId`**: return the existing post
  and its Evidence Pack without inserting anything (idempotent retry).
- **`PENDING`, `RESEARCHING` or `FAILED`**: reject with an appropriate error.

The publication transaction:

- Verifies authenticated ownership of the job.
- Loads the server's own stored and validated draft from the job record. Does
  not accept frontend-submitted reconstructed draft text as authoritative.
- Receives only minimal user-owned inputs: confirmed media references from the
  creator's own uploads, and the review acknowledgement.
- Rejects any job whose model identifier starts with `pepper-dev-fixture-`,
  regardless of client behaviour.
- Persists `human_reviewed_at` with the current timestamp.
- Creates the post through the public `PostService` contract.
- Atomically persists the immutable Evidence Pack in `post_evidence_pack`
  (see ADR-023), copying `model`, `provider_response_id`, `provider` and
  `prompt_version` from the job record.
- Atomically marks the job `PUBLISHED` and sets `published_post_id`.
- Returns the same post on repeated calls — enforced by unique database
  constraints on both `post_id` and `originating_job_id` in the pack table.

Liquibase migration adds `post_evidence_pack` and the uniqueness constraints.

### Mobile

- Publish action in `PepperDraftReview` enabled after the acknowledgement
  checkbox is ticked.
- On success, the creator is returned to the feed.

### Not included in Phase 1B

- Editing generated content before publish.
- Revision history.
- Evidence-aware re-publish.
- Visual badge design (badge naming is a separate product decision).

---

## Reader Evidence View 🔵

- Source cards visible on published Pepper-assisted posts in the feed and post
  card.
- Tap-through opens source URLs in a browser.
- Reads from `post_evidence_pack` or a normalised read model if query
  requirements justify one (see ADR-023).
- Requires: Phase 1B.

---

## Perspective Journey ⬜

Proposed concept: **First Take** (optional pre-evidence stance/confidence
reflection), **Explore Evidence** (inspect claims and sources), **Final Say**
(considered position after exploration).

The exact interaction model, the relationship between First Take, Final Say and
the existing vote model, and all data persistence decisions require a dedicated
specification and ADR before any implementation begins. The existing vote system
is not redefined as First Take by these documents.

Requires: Reader Evidence View.

---

## My Perspective Journal ⬜

A private, per-account space for a reader's perspective history across stories.

The Journal may record that a story was explored, together with reflections the
reader intentionally chooses to save. Raw browsing and source-click history are
not stored by default. Journal data is account-linked and never visible to other
users.

See [`docs/product/pepper-perspective-system.md`](../product/pepper-perspective-system.md)
§ Trust and privacy boundaries for the full privacy constraints.

Requires: Perspective Journey specification and ADR.

---

## Evidence Effect ⬜

Aggregate measurement covering changes or non-changes in stance, confidence,
reported understanding and perceived usefulness following evidence review.
Retaining a position after reviewing evidence is as valid as changing it; the
system reports what happened, not whether readers moved in a preferred direction.

A measurement approach must be designed and reviewed before this is built.
Do not conflate Evidence Effect with "percentage who changed their view."

Requires: Perspective Journey.

---

## Common Ground ⬜

Detection of shared facts, concerns, trade-offs or evidence that readers with
different perspectives each found useful or relevant. Not defined as groups
arriving at the same vote. Its metric is to be researched and validated.

Requires: Evidence Effect data at scale.
