---
name: evaluate-listing
description: Help a buyer check someone else's listing before they buy - is the asking price fair, wear and missing parts, recalls, red flags, what to offer and how to negotiate. Use when the user is buying something secondhand, asks "should I buy this" or if it is a good deal, shares a Facebook Marketplace or eBay link or screenshots of a listing, or asks how to answer a seller's counteroffer.
---

# Evaluate a Listing

Tell the user whether to buy one used item, and what to offer.

`/marketplace:evaluate-listing <listing link | saved listing | pasted text | screenshot files> [--budget=80] [--resale] [--country=GB]`

## When to use

The user may buy an item. To price one they own, use `/marketplace:comps`. To sell it, use `/marketplace:create-listing`.

## Required inputs

- **Listing**: a link, a `finds/*/listing.json`, pasted text or screenshots
- **Asking price** and **stated condition**: from the listing, else ask
- **Purpose**: personal use, unless the user wants to resell it. Resale needs the least profit they want, and the selling fees.
- **Budget, travel cost**: only if the user gives them
- **Country**: `--country`, else the country of the place or link in the request, else the saved setting "${user_config.country}", else the country of the search area "${user_config.search_area}". Add it as `--country <two-letter code>` to `sold-comps.js` and `offer.js`, not to the other scripts. If none of these tells it, leave it out: the scripts use the time zone and print the country. If they can't tell either, ask once.

If something is missing or conflicts, follow `${CLAUDE_PLUGIN_ROOT}/references/handling-ambiguity.md`.

## Process

Run each script as its own command, in the user's folder: don't `cd`, because saved files are found and written there. Never open a Facebook or eBay page yourself.

### 1. Read the listing

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/find-listings.js --item "<link>"
node ${CLAUDE_PLUGIN_ROOT}/scripts/find-listings.js --show <finds/.../listing.json>
```

A new link uses one request of the monthly quota. If it fails, give the reason and ask for the listing text or screenshot files. Say if a saved listing is over a day old.

**Stop here** if the item is sold, or has a title (car, motorcycle, trailer, boat). Say that this skill doesn't cover titled items.

Find the exact make, model and size **before** you search prices. Look at the photos for a model plate or label: make small copies with `node ${CLAUDE_PLUGIN_ROOT}/scripts/thumbs.js <folder>`, then `Read` the original of the photo that shows it. A plate beats the title and the model that the user named: if they differ, say so. If several models with different prices fit, ask the user or the seller.

### 2. Get the evidence

Save sold prices first. It reuses a fresh file. If it lists a file with a similar name, take that one if it is the same model and size, else add `--refresh`. If it says to add `--near`, use the center of the search area. Without one, ask once if you may send the listing's town to the price service. These are last asking prices: say so. If it fails, use its old file if there is one, else "none", and give the reason in the report. When it says that no API key is set, pass on its setup steps. Don't price from the file yourself: comps-researcher reads it, and returns the links.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js "<make model>" [--country GB]
```

Then start the agents in the background, in one message:

- **comps-researcher**: item, condition, country code, comps file path or "none", purpose `buy`.
- **condition-inspector** (if there are photos): photo folder or image files, the listing text, the item.

Meanwhile check recalls:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/recalls.js "<brand>" "<product words>"
```

The database is American. Outside the US, still check it, and follow `${CLAUDE_PLUGIN_ROOT}/references/recalls.md` for the user's own country. A match needs the same model, serial number and dates. Look at the results under another name too. For child car seats in the US, send the user to nhtsa.gov/recalls. If the check failed, say that recalls were not checked.

If you can't start agents, run the `comps` skill with purpose `buy`, and follow `${CLAUDE_PLUGIN_ROOT}/references/condition-inspection.md` yourself. Do the same for images that are only in the chat.

### 3. Look up known faults

Always search the web once: `<make model> common problems`. Then always open the best result with WebFetch, also when the search shows no faults: a search snippet is not a source. If it doesn't open, try the next one, three at most. Keep two faults at most that a question or a test can show, each named for this model by a repair guide, the maker or several owners. Leave out a fault whose page doesn't open or doesn't name it. Write "none found" only with a link to a page that you opened. Write "sources could not be opened" only if WebFetch failed on each page you tried, and "not checked" if you didn't try.

A known fault is about the model, not this item. It changes no grade, repair cost or verdict until a photo, the seller or a test confirms it.

### 4. Calculate the offer

Take `--fair` from `dropByGrade` in the `JSON:` line. Use the grade that the evidence supports, which can be lower than the seller's. Without enough evidence, use the seller's grade and say so. If `mayIncludeShipping` is true, say that the fair value can be too high.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/offer.js --asking 85 --fair 65 [--budget 80] [--repairs 10] [--travel 5] [--no-photos] [--country GB]
```

All amounts must be in one currency. If the listing and the fair value have different ones, give no offer and say so. Copy amounts with the currency as printed: the `$` in the format below stands for it.

- **No photo shows this item**: add `--no-photos`. If the listing can have photos that you don't have (pasted text, a failed download), first ask the user in the report for screenshots.
- **Shipped item**: add `--shipping <charge>`, 0 when free, and `--typical-shipping <typicalShipping from the JSON line>`. If that is `null`, leave it out and call the maximum cautious. For pickup, use neither.
- **No offers accepted**: add `--firm`.
- **Resale**: add `--resale --profit <amount> --fees <amount>`.
- **Repairs**: only for a confirmed fault that the grade doesn't cover, with a part price you can link or an amount from the user. Else leave it out and say so.

Use the numbers as printed, and give no other offer amount. Ask the user to send you the seller's answer. **`JSON: null`, or an auction or unknown price:** give no offer. Say what is missing.

### 5. Decide

| Verdict | When |
|---|---|
| **Skip** | `offer.js` says skip, a recall matches without a usable remedy, or there is a strong scam sign |
| **Ask first** | `offer.js` says ask first, or an answer could change the price or the decision: unknown model, a claim without a photo, a possible recall |
| **Negotiate** | `offer.js` says offer |
| **Buy** | `offer.js` says pay asking |

The first row that fits wins. For **Ask first**, tell the user which printed offer to make if the answers are good. Strong scam signs: payment outside the marketplace before you see the item, or by wire, gift card or cryptocurrency, a deposit before viewing, a refusal to show the item, or stock photos only. A very low price is a reason to check more, not proof.

### 6. Report

Use the format below. Write headings and text in the language that the user writes in. Keep names, links and amounts as they are. Write the message to the seller in the language of the listing. If that is another one, add a translation under it. When the seller answers, run step 4 again and draft the reply:

- **Photos**: check them as in step 2, and leave out `--no-photos`.
- **A price after your offer**: add `--offered <last offer> --counter <their price>`.
- **A price before any offer**: use it as `--asking`.

## Output format

```markdown
## {Item} — {Skip | Ask first | Negotiate | Buy}

{One or two sentences: the main reason.}

| Asking | Fair value | Opening offer | Target | Maximum |
|---|---|---|---|---|

**Price evidence:** {N} used comps, median ${median}, confidence {tier}. {source and date}

| Closest comps | Price | Sold or asking | Date | Condition |
|---|---|---|---|---|
| [{title}]({link}) | | | | |

**Condition:** {what the photos show, and what they don't}
**Recalls:** {match with link, possible match, none found, or not checked}
**Known faults of this model:** {up to 2: what fails, how to test it, [{source}]({link})}. {Or: none found in [{source}]({link}), sources could not be opened, or not checked}
**Seller and payment:** {ratings if shown, warning signs}

**Message to send**
> {short and polite, one printed offer, or for Ask first the key questions and no price, and one question about a known fault if there is one: ask what happens in use, not "does it work?". No pickup day, reason or other fact that the user didn't give}

**Check at pickup:** {3 to 6 checks for this item. For a shipped item: what to check on arrival}
**Pay:** {pickup: cash, after checking the item. Shipped: the marketplace's own checkout. Never wire, gift card or cryptocurrency. Say nothing else about what a payment app protects}
```

Show the 3 to 5 comps most like the item, with the links from the comps report, or "no link". Never make one. Without an offer, leave out its columns. With low confidence, call the fair value a rough guide.

## Verification

- Each amount matches the `price.js` or `offer.js` output. You added no offer of your own.
- Each comp shown has its link or "no link", and says sold or asking.
- Each condition statement says if it comes from a photo or the seller's text.
- With no photo of the item, the verdict is Ask first or Skip. An Ask first message names no price.
- Each known fault, and "none found", has a link that you opened with WebFetch. None is called a fault of this item without evidence.
- The message claims nothing false, such as another offer or a pickup day. No recall search is called proof of safety.
- You opened no eBay or Facebook page, and sent, offered and paid nothing.
