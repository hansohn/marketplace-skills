---
name: create-listing
description: Create a complete, ready-to-post listing file for a used item or a CSV of items, with pricing, Facebook Marketplace and eBay copy, and photo order. Use when the user wants to sell, list, post, cross-list or flip something, asks to make or draft a marketplace listing, or has a garage sale inventory.
---

# Listing

Write one `{ITEM_PREFIX}-Listing.md` for each item, in the CSV's folder, or the current folder without a CSV. Relative photo paths start there too. The user reviews it and posts it.

`/marketplace:create-listing [item name | items.csv] [--platforms=fb,ebay] [--location="City, ST ZIP"] [--country=GB] [--lang=de]`

## When to use

The full listing. For one part of it use `/marketplace:comps` (price), `/marketplace:curate-photos` (photo order) or `/marketplace:ebay-draft` (upload file from a finished listing).

## Required inputs

- **Item**: make, model, model number, color, year, condition, notes. From the CSV row, the user's text, or model tags in the photos. With no argument, ask what they are selling and where the photos are.
- **Photos**: the CSV `Photos` folder, else `./Photos/`.
- **Location**: `--location`, else the saved setting "${user_config.location}", else a saved memory, else other `*-Listing.md` files here, else ask once and offer to remember it. Use only a place the user gave.
- **Country**: `--country`, else the country of the place or link in the request, else the saved setting "${user_config.country}", else the country of the pickup location. Add it as `--country <two-letter code>` to `sold-comps.js` and `listing-fields.js`, not to the other scripts. If none of these tells it, leave it out: the scripts use the time zone and print the country. If they can't tell either, ask once.
- **Language** of the listing: `--lang`, else the saved setting "${user_config.language}", else leave it out: `listing-fields.js` takes it from the country. Add it to that script as `--lang <code>`.
- **Platforms**: the row's `Platforms`, else `--platforms`, else the saved setting "${user_config.platforms}", else a saved memory, else Facebook only. `fb` and `facebook` mean `fb-marketplace`.

The first source that has a value wins, without a question. When something is missing, or the facts conflict, follow `${CLAUDE_PLUGIN_ROOT}/references/handling-ambiguity.md`: ask with options.

## Process

Run each script as its own command, so saved permissions match. Open files with Read.

### 1. Check the items and their sold prices

For a CSV, run `node ${CLAUDE_PLUGIN_ROOT}/scripts/listing-fields.js <items.csv>`. It lists each row and any saved comps. For one item, run the next command: it reuses a saved file that is still good.

If any item has none or is marked `(old)` (over 90 days), fetch them all with one command. It skips items that have fresh prices. Don't ask the user first.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/sold-comps.js <items.csv or "make model"> --out <listing folder>/comps [--country GB]
```

For one new, unopened item, add `--new`. In a CSV, the condition of each row decides.

If it lists prices saved under a similar name, use that file if it is the same model and size, else add `--refresh`.

If it says to add `--near`, use the center of the search area "${user_config.search_area}". Without one, ask once if you may send a town to the price service, and use web search on a no. Never send the pickup location without a yes.

If it fails for an item, use its old file if it has one, else web search. Give the reason in the report. When it says that no API key is set, pass on its setup steps.

Done when every item has a comps file, or is marked for web search.

### 2. Research price and photos

For each item, start both agents in the background in one message:

- **comps-researcher**: item name, condition, country code, comps file path or "none", known MSRP.
- **visual-merchandiser**: photo folder, a filename prefix if several items share the folder, known defects.

Each returns two labeled blocks. If you can't start agents, run the `comps` and `curate-photos` skills yourself. If a block is missing or unusable, tell the user and offer to retry, continue without it, or take a price from them.

### 3. Compute the fixed fields

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/listing-fields.js <items.csv> --row <n> --msrp <MSRP row price> --list <final listing price>
node ${CLAUDE_PLUGIN_ROOT}/scripts/listing-fields.js --set 'Make=...' --set 'Model=...' --msrp ... --list ... [--country DE --location '<pickup location>' --lang de]
```

If comps says "seller decides", show its evidence and ask the user for a price. Then replace `--list` with `--set 'Asking=<price>'`. Pass `--msrp` only for a price that the maker or a store states as MSRP or list price. Use single quotes, and prices as plain numbers. Copy the output as printed, with the next text on a new line after a bare `>`; it is the same on every platform.

If it prints `LANGUAGE`, read `${CLAUDE_PLUGIN_ROOT}/references/translation.md` and write the whole file in that language, including what the agents and scripts gave you in English. Always add `--location` then.

### 4. Write the copy

Read `${CLAUDE_PLUGIN_ROOT}/platforms/<platform>.md` for each enabled platform (`fb-marketplace`, `ebay`), and `${CLAUDE_PLUGIN_ROOT}/references/placeholders.md`. Write one block per enabled platform, separated by `---`.

Every fact comes from the item data, the agents or a product page. Say that something works, or has no defects, only if the notes do. Doubts about price, photos or research go in your report, not in the copy buyers read. Seller statements come only from settings:

- `{HOME_FACTS}`: "${user_config.home_facts}"
- `{PICKUP_TERMS}`: "${user_config.pickup_terms}"

An empty setting leaves the sentence out.

### 5. Assemble and check

Fill `${CLAUDE_PLUGIN_ROOT}/templates/listing.md`:

| Placeholder | Content |
|---|---|
| `{ITEM_DETAILS_BLOCK}` | `## Item Details`, the details table, then `### Condition Notes`: the CSV notes and the photo observations in one paragraph |
| `{PRICING_ANALYSIS_BLOCK}`, `{PRICING_RECOMMENDATION_BLOCK}` | comps Block 1 and Block 2. If `PRICE_SOURCE` is the Asking column, set "Final listing price" to `FINAL_PRICE` and say that the seller chose it. Keep the list and drop rows |
| `{LISTING_DATA}` | as printed by `listing-fields.js`, with its `labels` filled in if it has them: the other scripts read it |
| `{PLATFORM_LISTINGS}` | the blocks from step 4 |
| `{PHOTOS_BLOCK}` | curate-photos Block 1, or the shot list, under the heading `## Recommended Photos` |
| `{RESEARCH_DATE}`, `{RESEARCH_NOTES}` | today as `Month D, YYYY`; one sentence naming the price and MSRP sources |

Ask before replacing an existing file. Then run:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/check-listing-file.js <file> [--photos <folder>]
```

Done when it prints OK. Fix what it reports, and ask the user for values only they know.

### 6. Report

Answer in the language of the user's request, also if the listing is in another one. For each item: file, list and drop price with confidence, photos used and skipped, and any judgment call (for example, `Asking` replaced the comps price). Say if there are no photos yet.

- Facebook: if there are no offers in about a week, use Renew when Facebook shows it, then move to the drop price.
- eBay: the price assumes that the buyer pays shipping. If comps gives an amount for free shipping, add it to the final price and report that too. Offer `/marketplace:ebay-draft`.

## Verification

- `check-listing-file.js` prints OK for every file.
- Each known defect appears in the copy and has its own photo slot. An expiration date appears in the condition text.
- Integral parts are not listed as extras.
- No location, home fact or payment term appears that the user didn't supply.
- A listing in another language has the same facts, amounts and defects. If the user may not read that language, the report offers a translation.
- Nothing was posted or published.
