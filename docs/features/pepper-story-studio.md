# Pepper Story Studio — Feature Specification

See also:
- [`docs/product/pepper-perspective-system.md`](../product/pepper-perspective-system.md) — product vision and privacy constraints
- [`docs/plans/pepper-perspective-roadmap.md`](../plans/pepper-perspective-roadmap.md) — phased delivery status

---

## What it is

Story Studio is the creator workflow that hosts the Pepper AI research assistant. A creator
switches between **Manual** mode (writing directly) and **Pepper** mode at any time during post
composition. These docs cover the Pepper mode flow only.

---

## Phase 1A — Research and read-only evidence review

### Creator flow

1. Creator opens Story Studio and selects Pepper mode.
2. Creator enters a topic prompt and taps Generate.
3. Pepper researches live sources asynchronously. The app polls the job while showing progress.
4. When the draft is ready, `PepperDraftReview` renders the full draft for creator review.
5. The creator reads the claims and their linked sources. The Publish action is not available
   until Phase 1B.

### `PepperCompose` — seven states

| State | `status` | `starting` | `failureKind` | What the UI shows |
|---|---|---|---|---|
| Idle | `null` | `false` | `null` | Prompt input |
| Starting | `null` | `true` | `null` | Spinner while POST is in flight |
| Pending | `PENDING` | `false` | `null` | "Research starting…" |
| Researching | `RESEARCHING` | `false` | `null` | "Researching live sources…" |
| Draft ready | `DRAFT_READY` | `false` | `null` | `PepperDraftReview` |
| Job failed | `FAILED` | `false` | `job_failed` | Error message with retry |
| Network failure | any | `false` | `start_network` / `poll_network` | Network error with retry / resume |

`poll_network` preserves the job ID so `resumePolling()` can retry the same job without a new POST.
`start_network` returns to idle; the creator must re-enter the prompt.

### `useAgentJob` hook

Manages all async job lifecycle transitions. Key design constraints:

- **Operation token pattern** — `opRef.current` is incremented on every new `start()` and
  `reset()`. All in-flight POST and GET closures capture their own token and discard responses
  when the token no longer matches. This protects against stale responses after reset or unmount.
- **Synchronous start guard** — `startInFlightRef` is set before the first `await` so two rapid
  taps cannot both enter the async path in the same event-loop turn.
- **Single-flight poll guard** — `pollInflightRef` prevents a new GET from starting if the prior
  one is still awaited.
- **Consecutive network failure counter** — `networkFailRef` distinguishes transient connectivity
  loss from a genuine backend `FAILED` status. After `MAX_NETWORK_FAILURES` (5) consecutive poll
  failures, the hook dispatches `POLL_NETWORK_ERROR` rather than marking the job failed.

### Source validation

The backend validator confirms that every claim URL in the generated draft appeared in the
provider-returned citation set. This prevents the model from fabricating source links and gives the
reviewer traceable evidence.

**What it does not prove:** that the source genuinely supports the claim or that the evidence is
reliable. The creator must assess that during review.

### Fixture safety warning

When the job's `model` identifier starts with `pepper-dev-fixture-`, `PepperDraftReview` renders a
visible warning: the draft uses deterministic test content and must not be published. This
warning is client-side only. Phase 1B adds server-side rejection.

### Development mode

Run with `AGENT_PROVIDER=mock bun run dev` to activate `MockUnbiasedPostGenerator`. The mock
returns deterministic fixture content using only `https://example.com/pepper-fixture/*` source
URLs. No xAI API key is required.

---

## Phase 1B — Evidence-preserving publication (proposed)

### Prerequisites

`provider` (e.g. `"xai-grok"`) and `prompt_version` (e.g. `"unbiased-post-v1"`) are not currently
stored on `agent_generation_job`. Both must be added to `GenerationResult` and persisted on the job
before Phase 1B begins, so they can be copied to the Evidence Pack at publish time rather than
re-derived from current configuration.

### Publish endpoint — `POST /agent/jobs/{jobId}/publish`

State-dependent behaviour:

- **`DRAFT_READY`** — performs the publication transaction.
- **`PUBLISHED` with an existing `publishedPostId`** — returns the existing post and its Evidence
  Pack without inserting anything (idempotent retry safe).
- **`PENDING`, `RESEARCHING` or `FAILED`** — rejects with an appropriate error.

The publication transaction:

- Verifies authenticated ownership of the job.
- Loads the server's own stored and validated draft from the job record. Does not accept
  frontend-submitted reconstructed draft text as authoritative.
- Receives only minimal user-owned inputs: confirmed media references from the creator's own
  uploads, and the human review acknowledgement.
- Rejects any job whose model identifier starts with `pepper-dev-fixture-`, regardless of client
  behaviour.
- Records `human_reviewed_at` with the current timestamp.
- Creates the post through the public `PostService` contract.
- Atomically persists the immutable Evidence Pack in `post_evidence_pack` (see ADR-023),
  copying `model`, `provider_response_id`, `provider` and `prompt_version` from the job record.
- Atomically marks the job `PUBLISHED` and sets `published_post_id`.
- Enforced idempotency: database uniqueness constraints on both `post_id` and `originating_job_id`
  in the pack table prevent duplicate rows.

**Not included in Phase 1B:** editing generated content before publish, revision history.

### Mobile — Phase 1B additions

- Publish action in `PepperDraftReview` enabled after the human review acknowledgement checkbox
  is ticked.
- On success, the creator is returned to the feed.

---

## Language requirements

Use these terms consistently:

| Correct | Avoid |
|---|---|
| Pepper-assisted | AI-generated, AI-written |
| Source-linked | Sourced |
| Evidence-backed | Fact-checked |
| Human-reviewed | Verified |

The field `isUnbiased` is an implementation detail; it must not be exposed in UI copy or
documentation as a product label. Badge naming for Pepper-assisted posts is a separate product
decision.

---

## Privacy and trust

- xAI credentials stay server-side. They are never sent to the client.
- The job's `model` identifier is returned to the client for audit and fixture detection. No
  other provider internals are exposed.
- Development fixture content must never reach production. The client-side warning is not
  sufficient; the server must reject publish attempts for fixture model identifiers.
- The creator's human review acknowledgement is a product requirement, not only a UI detail. It
  is recorded server-side with a timestamp. Publish is not enabled without it, and the backend
  confirms it was submitted with the publish request.

---

## Acceptance criteria (Phase 1A)

- All targeted frontend tests pass with zero React `act()` warnings.
- TypeScript type-checking and ESLint pass with no suppressions added for this feature.
- Development fixture warning is shown when `model` starts with `pepper-dev-fixture-`.
- Development fixture warning is absent for real model identifiers.
- `useAgentJob` operation token correctly discards stale POST responses after `reset()` and after
  unmount.
- All seven `PepperCompose` states render without error.
- `MockUnbiasedPostGenerator` is activated by `AGENT_PROVIDER=mock` and rejected at augmentation
  time when the property is absent (Grok is selected by default).
- All backend unit tests for the mock generator and CDI provider selection pass.
