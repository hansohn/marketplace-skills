---
name: comps
description: Price a used item from eBay sold listings, or from web search when there are none. Use when the user asks what something is worth, what similar items sold for, resale value, price comps, or how much to ask for it.
---

# Marketplace Comps

Turn sold prices into a list price and a drop price for one used item.

## When to use

Pricing only. For a full listing use `/marketplace:create-listing`. Not for new retail prices, services or labor.

## Required inputs

- **Item**: make, model and model number if known
- **Condition**: New, Open Box, Used (Like New / Good / Fair) or For parts
- **Country**: `--country`, else the country of the place or link in the request, else the saved setting "${user_config.country}", else the country of a place the user named earlier. Add it as `--country <two-letter code>` to `sold-comps.js` and `price.js`. If nothing tells it, leave it out: the scripts use the time zone. If they can't tell either, ask once.
- **Known MSRP** (optional)
- **Purpose** (optional): `sell`, the default, or `buy` when another skill checks someone else's asking price

Ask for a missing item or condition. Offer options, per `${CLAUDE_PLUGIN_ROOT}/references/handling-ambiguity.md`.

## Process

### 1. Find the sold prices

Look for a saved file whose name matches the item in `./comps/` or `comps/` beside the CSV:

- **`.json`**: sold listings. Outside the US, the name ends in the country, such as `.gb.json`. Never use another country's. Print the rows with `node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js --show <file>`.
- **`.new.json`**: only new sales, never for a used item. A new item needs this file, or a `.json` with 3 new sales.
- **`.txt`**: a copied eBay page, such as Product Research. Read the sold prices, shipping, dates and titles from it. Skip rows without a real sale price: a price range, or an accepted offer.

If no file fits, it is over 90 days old, or `--show` says OLD FORMAT, fetch the prices. Skip this if another skill gave you a file or "none": it already tried to fetch. Use the file, even an old one, and give its date. For "none", use web search.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js "<make model>" [--new] [--country GB]
```

It gets used sales from the price service and saves the `.json`. For an unopened item, add `--new`: it saves `.new.json`. Each search uses monthly quota, so search once per item. If it lists files with a similar name, do what it prints. If it finds nothing, try one shorter name.

**eBay site not covered:** the script can use Facebook listings marked as sold near a town. Add `--near <latitude,longitude>` of the center of the search area "${user_config.search_area}". Without one, ask once if you may send a town to the price service. Never use the pickup location without a yes. On a no, or no result, use web search for that country.

If it fails, use an old file and give its date. Otherwise use `WebSearch` for sold prices. They are mostly asking prices: low confidence. A web price counts only if it is the price of one real listing or sale of this item, with a link. An opinion, an estimate or "they go for about $X", in a forum or a price guide, is not a price: never give it to `price.js` or show it in the table. Give the reason in the report. If no API key is set, pass on its setup steps. Never ask for the key or print it.

For rare or valuable items, a copied Product Research page (Seller Hub > Research) shows three years of sales. Never open eBay or Facebook pages yourself.

Done when you have rows to judge, or know that none exist.

### 2. Reject the wrong rows

Read every title, of new rows too, and list the row ids that are not the same item, working and complete:

- other models, sizes or generations
- replacement parts, "for parts", accessories sold alone
- lots, bundles and modified units

No row left? The saved sales are all for other items: say so, never price from them, and use web search as for "none". Don't repeat the same search. Fewer than 3 rows left? Widen to the model family and say so. Rows still mix variants? Use `--heterogeneous`.

### 3. Find the MSRP

Skip if it was given. Otherwise search for the manufacturer's price, or an authorized retailer's if that site is blocked. A lower street price goes in its own row, never in the MSRP row.

### 4. Calculate

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/price.js --condition "<condition>" --comps <file.json> --exclude 3,7
node ${CLAUDE_PLUGIN_ROOT}/scripts/price.js --condition "<condition>" 74.99+0 50+23 59  # .txt page: price+shipping, 0 = free. New item: only new rows
node ${CLAUDE_PLUGIN_ROOT}/scripts/price.js --condition "<condition>" --web 60 75      # prices from web search
```

The `.json` file has its own currency. For the other two, add `--country`. Never convert an amount or mix currencies. Copy the currency as printed: `$` stands for it below.

Use its numbers as printed. If it warns that the condition is not known, run it again with the listed grade that fits, or say that it was priced as Good. It leaves out "best offer accepted" rows whose real price is unknown. A new, unopened item is priced only from sales of new ones. **`NO VALUE FOR A NEW ITEM`** for a new item: do what that text says, and write "seller decides" for the prices in Block 2. The price is without shipping, so it fits local pickup and eBay with the buyer paying shipping. If the script says the result can include shipping, say so and leave "without shipping" out of the range label. If Node is missing, follow `${CLAUDE_PLUGIN_ROOT}/references/pricing-method.md` by hand.

Take a small, stated markdown for a defect the condition grade doesn't cover: "$72 baseline, −$7 for the seat puncture → **$65**".

**`LAST ASKING PRICE`** in the `--show` output: these are Facebook listings marked as sold. Title the section "Facebook — Listings Marked as Sold", write "last asking" next to each price and "Listed" above the dates. Never call them sale prices.

**No comps for a used item:** with an MSRP, suggest 40–60% of it and say there is no resale data. With neither, leave the tables empty, write `> ⚠️ No comparable sales data found.` and suggest another search phrase or a niche forum.

## Output format

In chat, write in the user's language, but keep names, links and amounts. For another skill, use English.

Return exactly these two blocks, each under its label. For the purpose `buy`, return Block 1, then the `JSON:` line that `price.js` printed, and nothing else. If it printed none, return Block 1 with the MSRP and the no-data warning, then `JSON: null`. Give no MSRP estimate as a used value.

### Block 1

```markdown
## Pricing Analysis

### Retail (New)
| Source | Price | Type |
|---|---|---|
| {brand} | {MSRP} | MSRP |
| {other source} | {street price} | Current new street price |

### eBay — Sold Listings ({item})
*Source: {eBay sold listings | eBay Product Research | Facebook, last asking prices}, {Month D, YYYY}*

| Date Sold | Description | Condition | Price | Shipping |
|---|---|---|---|---|
| {date} | [{title}]({link}) | | | |

**{Used | New} range, without shipping:** ${min} – ${max} · **Median:** ${median} · **Q1–Q3:** ${q1} – ${q3}
**Confidence:** {tier} — {N} {used | new} comps, {what was left out and why}
```

Show up to 12 rows that set the range. Link each title with the link that `--show` prints. If it says "no link", leave the title plain: never make a link. For web prices, title the section "Web search", link each source, and write "sold" or "asking" next to each price.

If you answer in chat and not in a listing file, show the 3 to 5 closest rows with their links.

### Block 2

```markdown
## Pricing Recommendation

| Scenario | Recommended Price | Rationale |
|---|---|---|
| List price | **${list}** | {reason} |
| No bites in 7–10 days | **${drop}** | {reason} |

**Final listing price: ${list}** · *{N} comps · confidence {tier}*

> {why this price, the eBay price with free shipping (final price plus the amount the script gives, if any), the condition or defect adjustment, and how far to trust it}
```

## Verification

- Every used price traces to a saved file or a linked listing or sale. No opinion or estimate is counted. The MSRP is from the maker, a retailer or the user. None comes from memory.
- The range, median, list and drop prices match the `price.js` output, apart from a stated defect markdown.
- Each comp has its link, or has none because the script printed "no link".
- The date shown is when the comps were collected.
- All amounts are in one currency, and none was converted.
- You opened no eBay or Facebook page.
