---
name: evaluate-listing
description: Help a buyer check someone else's listing before they buy - is the asking price fair, wear and missing parts, recalls, red flags, what to offer and how to negotiate. Use when the user is buying something secondhand, asks "should I buy this" or if it is a good deal, shares a Facebook Marketplace or eBay link or screenshots of a listing, or asks how to answer a seller's counteroffer.
---

# Evaluate a Listing

Tell the user whether to buy one used item, and what to offer. The user writes to the seller and pays.

`/marketplace:evaluate-listing <listing link | saved listing | pasted text | screenshot files> [--budget=80] [--resale]`

## When to use

The user may buy an item that someone else sells. To price an item they own, use `/marketplace:comps`. To sell one, use `/marketplace:create-listing`.

## Required inputs

- **Listing**: a link, a `finds/*/listing.json`, pasted text or screenshots
- **Asking price** and **stated condition**: from the listing, else ask
- **Purpose**: personal use, unless the user says that they want to resell it. Resale needs the least profit they want, and the selling fees.
- **Budget, travel cost** (optional): use them only if the user gives them

When something is missing or conflicts, follow `${CLAUDE_PLUGIN_ROOT}/references/handling-ambiguity.md`: ask with options.

## Process

Run each script as its own command, in the user's folder: don't `cd`, because saved files are found and written there. Never open a Facebook or eBay page yourself.

### 1. Read the listing

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/find-listings.js --item "<link>"
node ${CLAUDE_PLUGIN_ROOT}/scripts/find-listings.js --show <finds/.../listing.json>
```

A new link uses one request of the user's monthly quota. If it fails, pass on the reason and ask for the listing text, or screenshot files. A saved listing over a day old can have a new price or be sold: say so.

**Stop here** if the item is sold, or is a car, motorcycle, trailer, boat or anything else with a title. Say that this skill doesn't cover titled items.

Find the exact make, model and size **before** you search prices. Look at the photos for a model plate or label: make small copies with `node ${CLAUDE_PLUGIN_ROOT}/scripts/thumbs.js <folder>`, then `Read` the original of the photo that shows it. A plate beats the title, and beats the model that the user named: if they differ, tell the user. If they fit several models with different prices, ask, or add it to the questions for the seller.

### 2. Get the evidence

Save sold prices first. It reuses a saved file that is still good:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js "<make model>"
```

Then start both agents in the background in one message:

- **comps-researcher**: item, condition, comps file path or "none", purpose `buy`.
- **condition-inspector**: photo folder or image files, the listing text, the item.

Meanwhile check recalls:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/recalls.js "<brand>" "<product words>"
```

Match a recall by model, serial number and dates before you call it a match. Look at the results under another name too. The data leaves out most child car seats: send the user to nhtsa.gov/recalls for those. "None found" is not "safe". If the check failed, say that recalls were not checked.

If you can't start agents, run the `comps` skill with purpose `buy`, and follow `${CLAUDE_PLUGIN_ROOT}/references/condition-inspection.md` yourself. Do the same for images that exist only in the chat, because agents can't see them.

### 3. Look up known faults

Always do this, also for a cheap item. Search the web once: `<make model> common problems`. Never open an eBay or Facebook page. Keep two at most, and only if a page that you can link names the fault for this model, and a question or a test can show it. A repair guide, the maker or several owners count. One complaint doesn't. If nothing fits, say "none found". Say "not checked" only if the search failed or you have no search tool.

A known fault is about the model, not this item. It changes no grade, repair cost or verdict until a photo, the seller or a test confirms it.

### 4. Calculate the offer

Take `--fair` from `dropByGrade` in the `JSON:` line. Use the grade that the evidence supports, which can be lower than the seller's. If there is not enough evidence, use the seller's grade and say so. If `mayIncludeShipping` is true, say that the fair value can be too high.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/offer.js --asking 85 --fair 65 [--budget 80] [--repairs 10] [--travel 5]
```

- **Shipped item**: add `--shipping <charge>`, 0 when free, and `--typical-shipping <typicalShipping from the JSON line>`. If that is `null`, leave it out and say that the maximum is cautious. For pickup, use neither.
- **No offers accepted**: add `--firm`.
- **Resale**: add `--resale --profit <amount> --fees <amount>`.
- **Repairs**: only for a confirmed fault that the grade doesn't cover, with a part price you can link or an amount from the user. Otherwise leave it out and say so.

Use the numbers as printed, and give no other offer amount. For a later round, tell the user to send you the seller's answer. **`JSON: null`, or an auction or unknown price:** give no offer. Say what is missing.

### 5. Decide

| Verdict | When |
|---|---|
| **Skip** | `offer.js` says skip, a recall matches without a usable remedy, or there is a strong scam sign |
| **Ask first** | an answer could change the price or the decision: unknown model, a claim without a photo, a possible recall |
| **Negotiate** | `offer.js` says offer |
| **Buy** | `offer.js` says pay asking |

The first row that fits wins. Strong scam signs: payment outside the marketplace or by wire, gift card or cryptocurrency, a deposit before viewing, a refusal to show the item, or stock photos only. A price far below value is a reason to check more, not proof.

### 6. Report

Use the format below. If the seller answers with a price, run step 4 again with `--offered <last offer> --counter <their price>`, and draft the reply.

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
**Known faults of this model:** {up to 2: what fails, how to test it, [{source}]({link})}. {Or: none found, or not checked}
**Seller and payment:** {ratings if shown, warning signs}

**Message to send**
> {short and polite, one offer or the key questions, and one question about a known fault if there is one: ask what happens in use, not "does it work?". No pickup day, reason or other fact that the user didn't give}

**Check at pickup:** {3 to 6 checks for this item. For a shipped item: what to check on arrival}
**Pay:** {a method with buyer protection. Never wire, gift card or cryptocurrency}
```

Show the 3 to 5 comps that are most like the item, with the links from the comps report. Write "no link" if there is none, and never make one. An asking price is not a sale: label it. Leave out the offer columns when there is no offer. With low confidence, say that the fair value is a rough guide.

## Verification

- Each amount matches the `price.js` or `offer.js` output. There is no fallback offer of your own, and none above the maximum.
- Each comp shown has the link from the comps report, or "no link", and says sold or asking.
- Each condition statement comes from a photo or the seller's text, and says which.
- Each known fault has a link, and isn't described as a fault of this item without evidence.
- An empty or failed recall search is not called safe.
- The message doesn't claim anything false, such as another offer, or a pickup day that the user didn't give.
- You opened no eBay or Facebook page, sent no message, made no offer and paid nothing.
