# 0014 — Compare sold prices without shipping

**Status:** Accepted. Changes the price basis of [0007](0007-deterministic-pricing-math.md).

## Context

`price.js` used the item price and ignored shipping. For a bulky item this mixes two
things. On December 23, 2026, twelve used Strider 12 Sport sales gave a list price of
$100. Four of the five free-shipping sales were at $78 to $100, with the seller paying
for shipping. The paid-shipping sales had a median of $63, plus a median charge of $24.

## Decision

- Prices are compared without shipping. The typical charge is the median of the paid
  charges in the same set, and it is subtracted from free-shipping prices.
- Nothing is changed with fewer than three paid charges, or when the typical charge is
  above half the median free-shipping price. When over a quarter of the prices can still
  include shipping, the output says so and confidence is at most medium.
- One price serves both platforms. A Facebook buyer picks up, and an eBay buyer pays
  shipping on top. The output also gives the amount to add for free
  shipping on eBay.

## Consequences

- List prices of bulky items go down. Small items change little.
- The typical charge is an estimate. The cost to a seller depends on distance and size.
- Sales with unknown shipping are used as they are.
- Files saved before this change do not record free shipping. They count as old, so they
  are fetched again.
