# 0018 — Detect the country, and never convert a price

**Status:** Accepted. Language added by [0019](0019-listings-in-other-languages.md), and prices and recalls
in other countries by [0020](0020-prices-and-recalls-in-other-countries.md). Extends [0013](0013-price-providers-and-key-file.md) and [0016](0016-find-listings.md).

## Context

The plugin assumed US dollars, miles and ebay.com. The services cover more: Facebook Marketplace
search works at any point on the map, and CompSniper reads eight eBay sites. Prices of an item differ
between countries, so a US price is wrong for a seller in Germany.

## Decision

- **The country sets the rest.** The currency, the distance unit and the eBay site follow from it.
  `scripts/regions.js` holds the tables. Number formats come from the `Intl` data in Node.
- **The country is detected.** The order is `--country`, a place or link in the request, the saved
  setting, a saved location, then the time zone. The skill does the first steps, because a script can't
  read the plugin settings or understand a place name. The script does the last one. Nothing is
  looked up online. The language of the computer is not used: many people outside the US use US English.
- **Each output names the country**, so that a wrong guess is easy to see. If nothing tells the
  country, such as the time zone UTC, the script stops and asks for it.
- **Prices are never converted.** An exchange rate would hide that the markets differ. A price in
  another currency is shown, but not ranked or used as a comp.
- **Only sellers in the country count, where the service can filter for them**: the UK, Germany, France,
  Italy and Australia. In a live test, eBay UK also returned sales with £50 to £90 for shipping. Results
  for Canada and Spain can still include sellers abroad. The US search is unchanged.
- **Saved files are separate for each country**: `strider.json` is from the US, `strider.gb.json` from
  the United Kingdom. Files without a country are from the US.
- **An amount that can be read in two ways is an error.** `1.299` is 1299 in Germany, and unclear in the US.
- **Formulas stay in dollars.** For a currency such as yen, the amounts are divided by a round step
  first (100 for yen), so that the rounding makes sense. The step doesn't follow the exchange rate.
- **A listing file has a hidden line** with its country and currency, because `check-listing-file.js`,
  `ebay-draft-csv.js` and `answer-offer.js` read its prices again.

## Consequences

- Countries whose eBay site CompSniper doesn't cover, or that have none, get prices from web search,
  with low confidence.
- eBay drafts outside the US need the template of the seller's own site. Nobody has tested that upload.
- Text is still English, and recalls are still from the US only.
