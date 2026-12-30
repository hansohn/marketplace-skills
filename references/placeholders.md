# Listing copy fields

`create-listing` step 4 reads this once per run. Fields printed by `listing-fields.js` are not
here: copy those as printed.

## Rules

- Take each value from the CSV first, then the agents' findings, then the product page.
- Be specific: "light scratches on the bottom panel", not "great condition".
- If a value is unknown, write `[NEEDS USER INPUT: what is missing]`. `check-listing-file.js`
  stops on it, so ask the user before finishing.
- Keep the `> ` prefix on every line inside a body.
- An empty section disappears completely, header included.

## All platforms

| Placeholder | Value |
|---|---|
| `{MAKE}` `{MODEL}` `{MODEL_NUMBER}` `{COLOR}` `{YEAR}` | CSV columns |
| `{EBAY_CONDITION}` | As printed. If it is `(empty)`, take one of: New, New other (see details), Manufacturer refurbished, Seller refurbished, Used, For parts or not working |
| `{LOCATION}` | The place from the location step. `City, ST ZIP` in the US, else the town and postcode as written in that country |
| `{KEY_DIFFERENTIATOR}` | 3–6 words that set this item apart, such as "Ages 18mo–5yr" |
| `{ONE_SENTENCE_VALUE_HOOK}` | What it is and why someone wants it |
| `{HONEST_CONDITION_SUMMARY}` | The condition grade plus the wear that notes and photos show |
| `{FEATURES_BULLETS}` | 3–6 lines, each starting `> - ` |
| `{INCLUDES_SECTION}` | See below |
| `{KNOWN_ISSUES_SECTION}` | The platform's header, one `> - ` line per defect, then `>`. Empty with no defects |

### `{INCLUDES_SECTION}`

If `EXTRAS_IN_NOTES` is `no`, it is empty. Otherwise list only the extras named in the
notes, and leave out parts the product always has (a stroller's canopy, basket and harness;
a bike's seat and wheels; a laptop's screen and charger). If nothing is left, it is empty.
Use the same text on every platform:

```text
> **Includes:**
> - {extra}
>
```

## eBay only

| Placeholder | Value |
|---|---|
| `{KEY_FEATURE_OR_SPEC}` | Search keywords without punctuation, such as "Anti Glare 8GB" |
| `{EBAY_CATEGORY_PATH}` | Best category path. Add "(check)" if unsure |
| `{EBAY_CONDITION_DESCRIPTION}` | 1–2 factual sentences: what works, what doesn't, visible wear |
| `{EBAY_TYPE}` | Item type, such as "Balance Bike" |
| `{EBAY_EXTRA_SPECIFICS}` | One `\| Field \| Value \|` row per CSV `Specifics` pair, plus others you can confirm. Starts with a line break. Empty with none |
| `{EBAY_SHIPPING}` | From the user, else `calculated at checkout`, or `not available` for bulky items. Mention the choice in the report |
| `{EBAY_RETURNS}` | From the user, else `No returns`. Mention the choice in the report |
