# 0022 — Price a new item only from sales of new ones

**Status:** Accepted. Changes the condition factor for New of [0007](0007-deterministic-pricing-math.md).

## Context

The script priced a new item as the used price plus 10%. For a balance bike with a used median of $50 that gave $55, but
the bike costs $140 to $170 new, and a new one sold for $150. A seller would have asked far too little. A buyer would have
been told that a good price was too high.

"Like new" also counted as new in `find-listings`. It describes a used item in excellent condition.

## Decision

- **New means unopened.** Open box is a separate grade. Like New is a used grade.
- **Three or more sales of new ones** set the price, without a condition factor.
- **With fewer, there is no value.** The script prints the sales and tells the skill to show them with the lowest retail
  price. A fixed share of the retail price would be a guess.
- **The retail price is the ceiling for a buyer, but not for a collectible, limited or discontinued item.** These can sell
  above it.
- **The script prints this rule**, because the model does not always open a reference file.

## Consequences

- A new item has its own search (`sold-comps.js --new`), which replaces the search for used ones, so it costs no extra
  request. Only an item that turns out to be used needs a second one.
- The new sales have their own file, `<item>.new.json`, so neither search replaces the other's prices.
- Where eBay sales are not covered, a new item gets no value. The Facebook fallback only finds used items.
- A seller of a new item often has to set the price.
- The model decides if an item is collectible, limited or discontinued. The script cannot know that.
