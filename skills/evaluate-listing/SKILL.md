---
name: evaluate-listing
description: Help a buyer check someone else's listing before they buy - is the asking price fair, wear and missing parts, recalls, red flags, what to offer and how to negotiate. Use when the user is buying something secondhand, asks "should I buy this" or if it is a good deal, shares a Facebook Marketplace or eBay link or screenshots of a listing, or asks how to answer a seller's counteroffer.
---

# Evaluate a Listing

`/marketplace:evaluate-listing <listing link | saved listing | pasted text | screenshot files> [--budget=80] [--resale] [--country=GB]`

## When to use

For an item that the user owns: `/marketplace:comps` or `/marketplace:create-listing`.

## Required inputs

- **Listing**: a link, a `finds/*/listing.json`, pasted text or screenshots
- **Asking price** and **stated condition**: from the listing, else ask
- **Purpose**: personal use, unless the user says resale.
- **Budget, travel cost**: only if the user gives them
- **Country**: `--country`, else that of the place or link in the request, else the saved setting "${user_config.country}", else that of the search area "${user_config.search_area}". Add `--country <two-letter code>` to `sold-comps.js` and `offer.js` only. If unknown, leave it out and do what the scripts say.

If input is missing or conflicts, follow `${CLAUDE_PLUGIN_ROOT}/references/handling-ambiguity.md`.

## Process

Run each script as its own command, in the user's folder: don't `cd`. Never open a Facebook or eBay page yourself.

### 1. Read the listing

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/find-listings.js --item "<link>"
node ${CLAUDE_PLUGIN_ROOT}/scripts/find-listings.js --show <finds/.../listing.json>
```

A new link uses one request of the monthly quota. If it fails, say why and ask for the text or screenshots as files. Say if a saved listing is over a day old.

**Stop here** if the item is sold, or has a title (car, motorcycle, trailer, boat).

Find the exact make, model and size **before** you search prices. For a model plate or label, make small copies with `node ${CLAUDE_PLUGIN_ROOT}/scripts/thumbs.js <folder>`, then `Read` the original that shows it. A plate beats the title and the user: if they differ, say so. If several models with different prices fit, ask the user or the seller.

### 2. Get the evidence

Save sold prices first. If it lists files with a similar name, do what it prints. Leave the pricing to comps-researcher, also when comps are already saved.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js "<make model>" [--new] [--country GB]  # --new: unopened
```

- **It asks for `--near`**: use the center of the search area, else ask before you send the listing's town. Call these last asking prices.
- **It turns out to be used**: search again without `--new`.
- **It fails**: use its old file, else "none". Report the reason, and the setup steps if no API key is set.

Then start the agents in the background, in one message:

- **comps-researcher**: item, condition, country code, comps file path or "none", purpose `buy`.
- **condition-inspector** (if there are photos): photo folder or image files, the listing text, the item.

Meanwhile check recalls:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/recalls.js "<brand>" "<product words>"
```

Outside the US, also follow `${CLAUDE_PLUGIN_ROOT}/references/recalls.md`. A match needs the same model, serial number and dates. Look at the results under another name too. For a child car seat in the US, name nhtsa.gov/recalls.

If you can't start agents, run the `comps` skill with purpose `buy`, and follow `${CLAUDE_PLUGIN_ROOT}/references/condition-inspection.md` yourself. Do the same for images that are only in the chat.

### 3. Look up known faults

Search the web once: `<make model> common problems`. Always open the best result with WebFetch, also when the search shows no faults: a snippet is not a source. If it fails, open the next, until one opens or three failed. Keep up to two faults that a question or a test can show, each named for this model on an opened page by a repair guide, the maker or several owners. "None found" needs a link to a page that you opened.

A known fault changes no grade, repair cost or verdict until a photo, the seller or a test confirms it on this item.

### 4. Calculate the offer

Take `--fair` from `dropByGrade` in the `JSON:` line, never from your own median, for the grade that the evidence supports. Without enough evidence, use the seller's grade and say so. If `mayIncludeShipping` is true, say that the fair value can be too high.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/offer.js --asking 85 --fair 65 [--budget 80] [--travel 5] [--no-photos] [--country GB]
```

If the two currencies differ, give no offer and say so. Copy the currency as printed: `$` stands for it below.

- **No photo shows this item**: add `--no-photos`. If the listing can have photos that you don't have, make screenshots the first request in the report.
- **Shipped, no offers accepted, resale, a confirmed fault that the grade doesn't cover, or the seller answered**: first read `${CLAUDE_PLUGIN_ROOT}/references/offer-cases.md`.

Give no offer amount that it didn't print. **`JSON: null`, a `null` grade (New: follow `noteIfNew`), an auction or unknown price:** give no offer, and say what is missing.

### 5. Decide

| Verdict | When |
|---|---|
| **Skip** | `offer.js` says skip, a recall matches without a usable remedy, or there is a strong scam sign |
| **Ask first** | `offer.js` says ask first, or an answer could change the price or the decision: unknown model, a claim without a photo, a possible recall |
| **Negotiate** | `offer.js` says offer |
| **Buy** | `offer.js` says pay asking |

The first row that fits wins. For **Ask first**, tell the user which printed offer to make if the answers are good. Strong scam signs: payment outside the marketplace before you see the item, or by wire, gift card or cryptocurrency, a deposit before viewing, a refusal to show the item, or stock photos only. A very low price alone is no proof.

### 6. Report

Write the report in the user's language, but keep names, links and amounts. Write the message in the language of the listing, translated below if the user writes in another. Ask for the seller's answer, then draft the reply as in `offer-cases.md`. More on payment: `${CLAUDE_PLUGIN_ROOT}/references/payment.md`.

## Output format

```markdown
## {Item} — {Skip | Ask first | Negotiate | Buy}

{The main reason, in one or two sentences.}

| Asking | Fair value | Opening offer | Target | Maximum |
|---|---|---|---|---|

**Price evidence:** {N} used comps, median ${median}, confidence {tier}. {source and date}

| Closest comps | Price | Sold or asking | Date | Condition |
|---|---|---|---|---|
| [{title}]({link}) | | | | |

**Condition:** {what the photos show, and what they don't}
**Recalls:** {match with link, possible match, none found, or not checked}
**Known faults of this model:** {up to 2: what fails, how to test it, [{source}]({link})}. {Or: none found in [{source}]({link}), sources could not be opened, or not checked}
**Seller and payment:** {ratings if shown, warning signs. If cash is the only way to pay that the seller names: carrying cash to meet a stranger is a security risk}

**Message to send**
> {one message only, short and polite. One printed offer, or for Ask first the key questions and no price. One question about a known fault, if any: what happens in use, not "does it work?". Only if the seller names just cash: ask for a digital payment at pickup, or eBay's checkout for an eBay item. No pickup day or other fact that the user didn't give}

**Check at pickup:** {3 to 6 checks for this item, on arrival if shipped}
**Pay:** {pickup: a digital payment, not cash, on the spot after checking the item. It is final. eBay or shipped: the marketplace's own checkout}. Never wire, gift card or cryptocurrency.
```

Show the 3 to 5 comps most like the item, with the links from the comps report, or "no link". Without an offer, leave out its columns. With low confidence, call the fair value a rough guide.

## Verification

- Steps 2 and 3 ran: comps-researcher, recalls and known faults.
- Each amount matches the `price.js` or `offer.js` output.
- Each comp says sold or asking, and no link is made up.
- Each condition statement says if it comes from a photo or the seller's text.
- Without a photo of the item, the verdict is Ask first or Skip. An Ask first message names no price.
- You opened the link of each known fault and "none found".
- Cash-only seller: the report warns, the message asks for digital.
- The message claims nothing false. No recall search is called proof of safety.
- You opened no eBay or Facebook page, and sent, offered and paid nothing.
