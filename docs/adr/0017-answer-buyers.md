# 0017 — Calculate a seller's counteroffer with a formula, and keep the lowest price private

**Status:** Accepted. Extends [0015](0015-offer-math-and-listing-evaluation.md) to sellers.
Payment advice changed by [0021](0021-digital-payment-at-pickup.md).

## Context

The plugin stopped helping a seller after the listing was posted. Sellers then get low offers,
questions and scams. A model that picks a counteroffer by feel gives a different number each time,
and it can tell the buyer the lowest price.

## Decision

- **`answer-offer.js` calculates every counteroffer** from the listed price, the lowest price and
  the offer. It says to accept, counter, hold or decline.
- **The counteroffer is halfway to the buyer, but never more than halfway to the lowest price.**
  The first reply doesn't give it away, except for cheap items with no whole dollar in between.
  After a counteroffer, when 10% of the listed price or less is left, the script goes to the
  lowest price and marks it `(last)`. After a counteroffer, it accepts an offer that close, if
  the offer is not below the lowest price.
- **An offer under half of the listed price gets no lower price**, as in ADR 0015, unless the
  seller would take it.
- **The lowest price comes from the user**, else from the drop price in the listing file. The skill
  says which one it used.
- **An offer over 10% above the listed price is a scam sign.** A smaller one is accepted at the
  listed price.
- **A strong scam sign ends the talk.** The skill drafts no reply that continues the sale.
- **The skill sends nothing and saves nothing about the buyer.**
- No new agent. A reply needs one short calculation and the listing file.

## Consequences

- The steps are a choice, not a finding from sales data. The seller can answer differently.
- A buyer who refuses a counteroffer can leave. If their offer was not below the lowest price, the
  script says that the seller can still take it.
