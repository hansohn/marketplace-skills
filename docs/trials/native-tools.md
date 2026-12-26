# Trial: Facebook and eBay listing tools

Facebook and eBay can now write a listing from photos. This trial decides which fields,
if any, the plugin can leave to them. Until it is done, the plugin writes every field.

## Tools

| Tool | Where | What it drafts |
|---|---|---|
| Meta AI in Marketplace | Facebook app, Create listing | Title, description, category, price |
| Seller app | Separate Meta app, US | The same, for several items |
| eBay AI listing | eBay app, Sell | Title, category, item specifics, description |

Use whichever ones your account shows. Add no rows for a tool you don't have.

## Run it

Pick 5 items: one with a defect, one with extras, one with few sold prices, and two
ordinary ones.

1. Save sold prices for each item: `node scripts/sold-comps.js items.csv`.
2. Generate the plugin listing: `/marketplace:create-listing items.csv --platforms=fb,ebay`.
3. On your phone, start a listing in each tool with the same photos. Give it no other
   details at first. Take a screenshot of the draft, then close it without posting.
4. Fill in a copy of [`native-tools-results.csv`](native-tools-results.csv), one row for
   each item, tool and field. Keep the copy out of git: it describes your items.
5. Score it: `node scripts/score-trial.js <copy.csv>`.

## Columns

| Column | Value |
|---|---|
| `item`, `tool` | Your names, for example `strider`, `meta-ai` |
| `field` | `title`, `description`, `category`, `price`, `specifics` or `defects` |
| `value` | What the tool wrote. Empty means it drafted nothing, which counts as wrong |
| `reference` | For `price`, the used median from `comps`. For others, the correct fact |
| `right` | `y` or `n`: could you post it without an edit? Leave empty for `price` |
| `factual_error` | `y` if it states something untrue about the item, else `n` |

`defects` is right only if the draft names every defect in your notes.

## Decision rule

A tool can take over a field when all of these are true:

- It was right on at least 4 of 5 items.
- It made no factual errors in that field.
- For `price`, right means within 10% of the used median.

Five items is a small sample, so a pass means "try it", not "always trust it". Record
the result in an ADR before you change a skill.
