---
name: comps
description: Price a used item from eBay sold listings, or from web search when there are none. Use when the user asks what something is worth, what similar items sold for, resale value, price comps, or how much to ask for it.
---

# Marketplace Comps

Turn sold prices into a list price and a drop price for one used item.

## When to use

Pricing only. For a full listing use `/marketplace:listing`. Not for new retail prices, services or labor.

## Required inputs

- **Item**: make, model and model number if known
- **Condition**: New, Open Box, Used (Like New / Good / Fair) or For parts
- **Known MSRP** (optional)

Ask for a missing item or condition. Offer options, per `${CLAUDE_PLUGIN_ROOT}/references/handling-ambiguity.md`.

## Process

### 1. Find the sold prices

Look for a saved file whose name matches the item in `./comps/` or `comps/` beside the CSV:

- **`.json`**: sold listings. Print the rows with `node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js --show <file>`.
- **`.txt`**: a copied eBay Product Research page. Read the sold prices, dates and titles from it.

If there is no file, or it is over 90 days old, collect one. One page per item, one item at a time:

1. Open `https://www.ebay.com/sch/i.html?_nkw=<make+model>&LH_Complete=1&LH_Sold=1&_sop=13` with Playwright `browser_navigate`.
2. Save the text with `browser_evaluate`: function `() => document.body.innerText`, format `string`, filename `comps/page.txt`. Don't print it.
3. Parse it: `node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js "<make model>" --file comps/page.txt`

If it reports no listings, wait 5 seconds and repeat steps 2 and 3 once, in case the page was still loading. **If it reports a security check, stop.** Open no more eBay pages in this run, and say so in the report. Never retry, reload or work around the check.

After a security check, with no Playwright tools, or as a subagent, use `WebSearch` for sold prices. They are mostly asking prices, so the confidence is low. Mention that the user can get sold prices by running `node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js "<make model>"` and copying the page. For rare or valuable items, a copied Product Research page (Seller Hub > Research) is better still.

Stay signed out of eBay, and never open Facebook pages.

Done when you have rows to judge, or know that none exist.

### 2. Reject the wrong rows

Read every title and list the row ids that are not the same thing in used, working, complete form:

- other models, sizes or generations
- replacement parts, "for parts", accessories sold alone
- lots, bundles and modified units

Fewer than 3 rows left? Widen to the model family and say so. Rows still mix variants? Use `--heterogeneous`.

### 3. Find the MSRP

Skip if it was given. Otherwise search for the manufacturer's price, or an authorized retailer's if that site is blocked. A lower street price goes in its own row, never in the MSRP row.

### 4. Calculate

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/price.js --condition "<condition>" --comps <file.json> --exclude 3,7
node ${CLAUDE_PLUGIN_ROOT}/scripts/price.js --condition "<condition>" 74.99 50 59      # prices from a .txt page
node ${CLAUDE_PLUGIN_ROOT}/scripts/price.js --condition "<condition>" --web 60 75      # prices from web search
```

Use its numbers as printed. It leaves out new items, and "best offer accepted" rows, where eBay shows the asking price. If Node is missing, follow `${CLAUDE_PLUGIN_ROOT}/references/pricing-method.md` by hand.

Take a small, stated markdown for a defect the condition grade doesn't cover: "$72 baseline, −$7 for the seat puncture → **$65**".

**No used comps:** with an MSRP, suggest 40–60% of it and say there is no resale data. With neither, leave the tables empty, write `> ⚠️ No comparable sales data found.` and suggest another search phrase or a niche forum.

## Output format

Return exactly these two blocks, each under its label.

### Block 1

```markdown
## Pricing Analysis

### Retail (New)
| Source | Price | Type |
|---|---|---|
| {brand} | {MSRP} | MSRP |
| {other source} | {street price} | Current new street price |

### eBay — Sold Listings ({item})
*Source: {eBay sold listings | eBay Product Research}, {Month D, YYYY}*

| Date Sold | Description | Condition | Price |
|---|---|---|---|

**Used range:** ${min} – ${max} · **Median:** ${median} · **Q1–Q3:** ${q1} – ${q3}
**Confidence:** {tier} — {N} used comps, {what was left out and why}
```

Show up to 12 rows that set the range. For web prices, title the section "Web search" and link each source.

### Block 2

```markdown
## Pricing Recommendation

| Scenario | Recommended Price | Rationale |
|---|---|---|
| List price | **${list}** | {reason} |
| No bites in 7–10 days | **${drop}** | {reason} |

**Final listing price: ${list}** · *{N} comps · confidence {tier}*

> {why this price, the condition or defect adjustment, and how far to trust it}
```

## Verification

- Every price traces to a saved file or a linked search result. None comes from memory.
- The range, median, list and drop prices match the `price.js` output, apart from a stated defect markdown.
- The date shown is when the comps were collected.
- You opened only eBay's sold search, and stopped at any security check.
