# 0020 — Use last asking prices where eBay sales are not covered

**Status:** Accepted. Extends [0012](0012-sold-prices-from-compsniper.md) and [0018](0018-countries-and-currencies.md).

## Context

CompSniper reads the sales of eight eBay sites. In all other countries, prices came from a web search only.
CompSniper can also search Facebook listings that their seller marked as sold, at any point on the map. Facebook
doesn't show the sale price or the sale date. Recalls came from the American database only.

## Decision

- **Facebook listings marked as sold are the second source**, for countries whose eBay site is not covered. Covered
  countries always use eBay sales, because these are real sale prices.
- **They count as asking prices.** The saved file says so, the list price is their median, and the confidence is always
  low, as for web prices. The output says "last asking price" and "listed", never "sold for".
- **The search needs a point, and the user decides about it.** Without `--near`, the script fetches nothing and
  explains the option. The skills use the saved search area. They never use the pickup location without asking,
  because the point is sent to CompSniper. The point is not saved with the prices.
- **Copied eBay pages from other countries are saved as text**, and the `comps` skill reads them. A parser for each language
  would be guesswork without real pages.
- **Recalls outside the US come from a web search of the official site**, with a link for the user to check. Each authority
  has its own database, and some refuse automated reading. An empty search is never called "no recalls".
- **eBay drafts outside the US need the seller's own template.** The built-in one is refused, also for other countries that use US dollars.
- **The leak guard finds UK and Canadian postcodes.** Other countries use plain numbers, which look like any other number.

## Alternatives

- OpenWeb Ninja says that it covers more eBay sites. It needs a second key, and its data was not tested. It can be
  added as one file in `scripts/providers`.
- Asking prices of active listings: they include items that nobody buys at that price.

## Limits

- Sellers often mark an item as sold when they give up, or sell it for less.
- Sold items in Canada, Spain and the other covered countries don't use this source, even if eBay has few sales.
- Nobody has tested an eBay draft upload outside the US.
