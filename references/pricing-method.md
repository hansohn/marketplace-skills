# Deterministic pricing method (comps Step 4)

The `comps` skill's recommendation comes from plain, reproducible statistics — **no
model in the number**. `scripts/price.js` is the source of truth; run it and use its
output verbatim. This file documents the identical method for when the script can't run
(no Bash/Node) so you can compute it by hand — never eyeball or fabricate the stats.

Inputs: the **Pre-Owned** sold-item prices only (exclude New/parts, but see [New items](#new-items), "best offer accepted" rows whose real price is unknown). Condition grade and an optional "heterogeneous" flag (comp set mixes
incompatible variants, e.g. Strider Sport vs Pro vs Classic).

## Steps

0. **Take out shipping.** Every price must be for the item alone. With three or more paid
   shipping charges, take their median as the typical charge and subtract it from each
   free-shipping price. Leave out a free-shipping sale at or below that charge. With fewer
   charges, or a typical charge above half the median free-shipping price, change nothing.
   If over a quarter of the prices are not corrected or their shipping is unknown, say that
   the result can be too high and cap confidence at **medium**.
1. **Remove outliers — Tukey fences.** Sort the prices. Compute Q1 (25th pct) and Q3
   (75th pct) by linear interpolation. `IQR = Q3 − Q1`. Drop any price below
   `Q1 − 1.5·IQR` or above `Q3 + 1.5·IQR`. Report what you removed. Everything below uses
   the **cleaned** set.
2. **Central tendency — median, not mean.** Report Q1 / **median** / Q3 / IQR from the
   cleaned set. The median is robust to the skew a single high sale would add to a mean.
3. **List and drop prices (condition-adjusted).**
   - `list = round( P75(cleaned) × conditionFactor )` — the robust "upper cluster."
   - `drop = round( median(cleaned) × conditionFactor )` — the quick-sell midpoint (use
     if no bites in 7–10 days).

   Round both to whole units, or to the step of the currency in `scripts/regions.js` (100 for yen).

   For **web prices**, and for a saved file with `"asking": true` (Facebook listings marked as sold), use the median as the list price and the 25th percentile as the drop
   price. They are mostly asking prices, which run above sale prices. Skip step 0 for such a file: pickup prices have
   no shipping in them. Never call its prices sale prices.
4. **Confidence tier.** Web prices and `"asking": true` files are always **low**. With `dispersion = IQR / median`:
   - **high** — ≥ 8 cleaned comps and dispersion ≤ 0.35
   - **medium** — ≥ 4 comps and dispersion ≤ 0.60
   - **low** — otherwise
   A **heterogeneous** comp set caps confidence at **medium**.
5. **Percentile of the list price.** State where `list` lands among the cleaned comps
   ("~P73 of sold comps") — an honest read on how competitive it is.

## Condition factors (multiplicative)

| Grade | Factor |
|---|---|
| New / Brand New | none: see below |
| Like New / Open Box / New Other | 1.05 |
| Excellent | 1.05 |
| **Good / Used / Pre-Owned (baseline)** | **1.00** |
| Fair | 0.88 |
| For parts / Needs repair / Not working | 0.70 |

Any other condition counts as Good, and the script prints a warning.

## New items

**New** means unused and unopened. **Like New** is a used item in excellent condition. Used prices do not show what a new item is worth.

- **Three or more sales of new ones:** use only these, with the steps above and no condition factor. Open box sales do not count.
- **Fewer:** give no fair value, offer or list price. Show the sales and the lowest current retail price, with links. For a
  buyer, the retail price is the ceiling. A seller sets the price.
- **Exception:** a collectible, limited or discontinued item can sell above its retail price. Name no ceiling for it.

## Two rules the number can't capture

- **One price for both platforms.** The price is without shipping: a Facebook buyer picks
  up, and an eBay buyer pays shipping on top. For free shipping on eBay, add the typical
  charge. Add no other pickup premium.
- **Item-specific defects** not reflected by the grade (a seat puncture, a missing part,
  a dead pixel) warrant a small **manual markdown below** the calculator's list price —
  state it explicitly (e.g. "$72 baseline, −$7 for the seat puncture → **$65**").
