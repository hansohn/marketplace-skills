# Listings in another language

`create-listing` reads this when `listing-fields.js` prints `LANGUAGE`. The buyers read the listing, so
write it as a local seller would, not word for word.

## What to translate

- **Everything that is visible**: headings, tables, labels, the pricing reasons, the photo list, the last line.
  This includes text that a script or an agent gave you in English.
- **The seller's sentences** (home facts, pickup terms) and the fixed ones ("Retails new for", "2 available"): the same
  facts, nothing added or left out.
- **Item specifics**: use the names of the eBay site of the country, such as `Marke` and `Modell` on ebay.de.
- **The eBay condition**: the name on that eBay site, for example `Gebraucht` for `Used`.
- **Dates**: as people write them there.

**Not the report in chat.** Write that in the language of the user's request: an English request for a Spanish
listing gets a report in English.

## What stays as it is

- Amounts, exactly as printed, and the place, exactly as in `location` of the data line: don't inflect it.
- Brands, models, numbers, file names, links and the titles of sold listings.
- Bold text, such as **2 available**: the number stays in bold.
- The Markdown: `##`, `**Label:**`, `>` and tables in the same places.

## The data line

`LISTING_DATA` is a hidden line. The scripts use it to find the price in a translated file. Copy it, then fill in `labels`:

- Leave the English name on the left. Replace each `…` with your label, exactly as it is in the file, without
  `##`, `**` or the colon: `"Price":"Preis"` for `**Preis:** 70 €`.
- Remove only the labels of parts that this listing doesn't have: a platform that is not used, `Includes` without
  extras, or the price rows without price research.
  The line with the final price is always there.
- Use a label for one thing only, and use the same one on each platform.

`check-listing-file.js` names each label that doesn't fit, and text that is still in English.
