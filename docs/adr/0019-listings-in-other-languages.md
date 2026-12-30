# 0019 — Map translated labels to the English ones

**Status:** Accepted. Extends [0018](0018-countries-and-currencies.md).

## Context

Buyers read listings in their own language. The scripts found the price, the condition and the
sections of a listing file by its English labels, so a translated file broke the checks, the eBay
draft and the counteroffers. The plugin supports about 250 countries, too many for a table of translations.

## Decision

- **Claude writes the text, and the scripts check the facts.** `references/translation.md` has the rules.
- **The hidden data line maps the labels**: `"labels":{"Price":"Preis"}`. `language.js` puts the English
  labels back when a script reads the file. A price that the seller edits by hand is still the one that counts.
- **The checker verifies the map.** Each label must be filled in, used once and be in the file. Fixed English
  text that is left over is an error.
- **Facts in free sentences are checked by value**: the retail price, the quantity and the pickup place are in the
  data line and must be in the text.
- **The language comes from `--lang`, a setting or the country.** For countries with several
  languages, the script says so, and the skill takes the one that the user writes in, or asks.
- **Reports are in the language of the user, replies in the language of the buyer**, with a translation
  if the two differ.
- **English files don't change.** They have no labels and no language in the data line.

## Alternatives

- A hidden comment before each field: more for the model to copy, and nothing ties the comment to the visible value.
- The price in the data line only: a price that the seller edits by hand would be ignored.
- A table of translations: only possible for a few languages.

## Limits

- Nobody who speaks these languages has reviewed the wording.
- The checker can't tell if a defect was translated correctly. The skill offers a translation to the user.
- The word list for extras in the notes is English. In other languages, Claude decides.
