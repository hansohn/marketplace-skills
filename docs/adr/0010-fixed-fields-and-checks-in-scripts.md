# 0010 — Compute and check listing fields in scripts; seller facts come from settings

**Status:** Accepted. Extends [0002](0002-deterministic-locked-placeholders.md) and
[0003](0003-least-privilege-subagents.md).

## Context

- The `listing` skill used about 7,500 tokens. After compaction Claude Code keeps the
  first 5,000 tokens of a skill, so its final checks could be lost.
- Price, retail and quantity rules were prose that the model had to follow exactly.
- Every listing said "Smoke-free, pet-free home", and Facebook ones "Cash or Venmo",
  without asking the seller.
- The photo step was a shell loop. It stopped in zsh when an extension had no match, and
  it missed `.JPG` and `.HEIC` files.

## Decision

- `listing-fields.js` computes the fixed fields. `check-listing.js` checks the result.
  `thumbs.js` makes the small photo copies. `references/locked-fields.md` is removed.
- The model still decides which extras are real, because that needs product knowledge.
  The script only reports whether the notes mention extras at all.
- Location, platforms, home facts and pickup terms are plugin settings (`userConfig`).
  An empty setting adds nothing to the listing.
- Both agents preload their skill, run on Sonnet with a turn limit, skip `CLAUDE.md`, and
  state who calls them and what they return.

## Consequences

- Every skill fits within the 5,000 tokens that survive compaction.
- Rules in scripts have unit tests. Rules in prose did not.
- Node.js is now needed for the full flow. The skills describe the fallback for pricing
  and photos only.
