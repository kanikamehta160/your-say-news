# Pepper and the Perspective System

## The product problem

News tells people what happened. It rarely helps them understand how people with
different backgrounds, values and experiences actually think about it, or why.
The result is passive consumption: readers absorb a framing rather than forming a
considered position grounded in evidence.

Your Say News is built on a different premise: that understanding genuine public
sentiment — broken down by the characteristics that shape opinion — is more
valuable than being told what to think. The Pepper system is the mechanism that
connects evidence to perspective at scale.

## Pepper

Pepper is an AI research assistant that helps creators build source-linked,
evidence-backed stories. Given a topic prompt, Pepper researches live sources,
produces a concise, source-linked summary, surfaces the strongest arguments on
each side, and proposes a support question. Every claim it produces is linked to
a source from the provider's own search citations.

Pepper is a co-pilot, not an author. It produces a reviewable draft; a human
creator reviews the generated claims and their linked sources before anything is
published. Pepper-assisted stories are source-linked and human-reviewed. They are
not guaranteed balanced or neutral — that judgement belongs to the reader.

**What source validation does and does not prove.** The backend validator confirms
that each generated claim URL appeared in the provider-returned citation set. This
prevents the model from fabricating source links and gives the reviewer traceable
evidence. It does not prove that the source genuinely supports the claim or that
the evidence is reliable. The creator must assess that during review.

## Story Studio

Story Studio is the creator workflow that hosts Pepper. A creator may switch
between Manual mode (writing the post directly) and Pepper mode at any time.

In Pepper mode, the structured editorial workflow produces:

1. A concise, source-linked summary of the topic.
2. What supporters of the motion argue, with sources.
3. What opponents argue, with sources.
4. A proposed support question ("Do you agree that…?").

The creator reviews the generated claims and their linked sources before a
Publish action becomes available. This review is recorded server-side.

## The creator-to-reader evidence loop

Creator submits a topic → Pepper researches live sources → creator reviews the
draft and its sources → creator publishes → the Evidence Pack is preserved
permanently alongside the post → readers see the story and its sources → readers
engage with the topic and optionally explore the evidence → aggregate
understanding of how different people think about the topic accumulates over time.

## Perspective Journey [proposed]

A reader's path through a single story. Three steps are proposed; their exact
design and relationship to the existing vote model are open and require a
dedicated specification and ADR before any implementation begins.

### First Take

Before reviewing the evidence, the reader may record an initial stance and/or
confidence level. This is an optional personal baseline — not the official vote.

### Explore Evidence

The reader inspects the claims, their linked sources, and the arguments on each
side. Source links open in a browser; readers verify evidence for themselves.

### Final Say

The reader's considered position after exploring the evidence. Proposed as the
official vote, but the exact relationship between First Take, Final Say and the
existing vote model is an open design decision requiring its own specification
and ADR.

The existing vote system (Agree / Disagree on the support question) is not
redefined as First Take by these documents. Perspective Journey is a proposed
future concept.

## Evidence Effect [future concept]

An aggregate measurement of the relationship between reviewing evidence and
readers' reported stance, confidence, reported understanding and perceived
usefulness of the sources. Evidence Effect covers both changes and non-changes:
retaining a position after reviewing evidence is equally valid. The system
reports what happened across readers, not whether they moved in a preferred
direction.

A valid measurement approach must be designed and reviewed before this is built.
Do not claim the system measures understanding until such a measure has been
designed.

## Common Ground [future concept]

A future capability for detecting shared facts, concerns, trade-offs or evidence
that readers with different perspectives each found useful or relevant. Common
Ground is not defined as groups arriving at the same vote. Its metric is to be
researched and validated before any specification is written.

## My Perspective Journal [future concept]

A private, per-account space allowing a reader to follow their own thinking
across stories and topics over time.

**Two separate privacy boundaries apply.**

*Account-private journal data:* The reader's First Take, Final Say and any
reflections they intentionally choose to save are stored account-linked and are
visible only to that reader. The Journal may record that a story was explored,
together with reflections the user intentionally chooses to save. Raw
source-click, dwell-time and browsing histories are not stored in the Journal by
default. Journal data is never shared with other users, creators or the public.

*Aggregate Perspective Journey measurement:* For Evidence Effect, Common Ground
and other system metrics, data is stored against the characteristic snapshot —
never against identity — following the same PII boundary as the existing vote
model.

**The Journal must never become:**

- a public political profile;
- an advertising or commercial targeting signal;
- a follower-visible activity record;
- a feed-ranking or personalisation signal.

## Trust and privacy boundaries

- The creator's review acknowledgement is a product requirement, not only a UI
  detail. It is recorded server-side with a timestamp. Publish is not enabled
  without it, and the backend confirms it was submitted with the publish request.
- Evidence is immutable after publication. The exact reviewed structure — claims,
  sources, image guidance and provenance — is preserved permanently.
- Corrections, legal removals or unsafe-link handling use append-only revisions
  or tombstones with an audit reason. The original snapshot is never silently
  rewritten.
- xAI credentials stay server-side. Model and provider identifiers are recorded
  for auditability.
- Development fixture content must never reach production. The server rejects
  publish attempts for jobs produced by fixture model identifiers, regardless of
  client behaviour.

## What this system must never become

- A tool for generating one-sided content at scale behind a trust signal.
- A mechanism that publishes AI output without human review. The creator's
  inspection of claims and sources is non-negotiable.
- A profile of individual reading behaviour visible to anyone other than the
  account holder.
- A source-fabrication machine: the backend must reject any claim whose URL was
  not in the provider's own citation set.
- A publisher of development fixture content: fixture jobs must be rejected
  server-side, not only warned about in the UI.

## Success measures

- Creator time from topic prompt to a reviewed, publishable evidence draft.
- Proportion of published Pepper-assisted claims that retain source traceability
  (target: 100%).
- Evidence-view and source-open rates among readers.
- Reader-reported usefulness of the evidence.
- Confidence and understanding reflection completion rate, once Perspective
  Journey is built.
- Correction rate on published Evidence Packs.
- Privacy incidents: target zero.
- Fixture publication attempts rejected by the server: target 100%.

Stance change and Common Ground are descriptive aggregate outcomes to observe,
not targets to maximise.

## Phased delivery

| Phase | What it covers | Status |
|---|---|---|
| Phase 1A | Research and read-only evidence review | Complete on feature branch, awaiting review |
| Phase 1B | Evidence-preserving publication | Proposed |
| Reader Evidence View | Sources visible on published posts | Proposed |
| Perspective Journey | First Take, Explore Evidence, Final Say | Future — design and ADR required first |
| My Perspective Journal | Private per-account perspective history | Future |
| Evidence Effect | Aggregate stance/confidence/usefulness measurement | Future |
| Common Ground | Shared evidence across different perspectives | Future |

See [`docs/plans/pepper-perspective-roadmap.md`](../plans/pepper-perspective-roadmap.md)
for the full phased breakdown with status and dependencies.
