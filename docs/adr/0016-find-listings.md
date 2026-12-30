# 0016 — Search for items to buy with CompSniper

**Status:** Accepted. Extends [0012](0012-sold-prices-from-compsniper.md), [0013](0013-price-providers-and-key-file.md) and [0015](0015-offer-math-and-listing-evaluation.md).

## Context

A buyer needs current listings. The options were:

- **The eBay Browse API**: it has a local pickup filter. It covers eBay only, needs a
  developer account, and its license limits the use of eBay content to suggest prices.
- **secondhand-mcp**: it calls the private API of Facebook with a false browser identity.
- **CompSniper**: it covers both sites with the key that the plugin already uses.

Live tests in December 2026 found that a Facebook search returns the city, date and price
of each listing. An eBay search returns only the country of the seller. One $60 item had a
$181.85 shipping charge.

## Decision

- **CompSniper searches both sites**, through the optional `searchListings` function of a provider.
- **Only Facebook is local.** eBay results can be anywhere. Shipping counts in the total, the
  budget and the order, unless the buyer can collect a Facebook item.
- **The script ranks.** It compares what the buyer pays with the fair value for the grade. A
  condition that is missing or only "Pre-Owned" counts as Used (Good), and the output says so.
- **A place is a point.** Facebook knows few city names, and rejected "irvine". The skill turns any town
  into its latitude and longitude, and compares the places in the results with the town, because a
  model can give a wrong point. A geocoding service was rejected: one more company would get the place.
- **The search area is a separate setting.** Its coordinates are sent to CompSniper, so the user chooses
  how exact it is. It is never taken from the pickup location. It is not sent for eBay.
- **Unclear listings are named, not ranked.** If the user named a model, a title without the
  brand, model or size can hide an item that is priced too low, or a cheaper product. The skill names two at most, without a
  fair value, and the user decides whether to spend a request.
- **Name variants are searched too.** Sellers write "Snap-on toolbox" and "Snapon tool cart".
  eBay takes the alternatives in one request. Facebook does not, so each wording is a request,
  and the skill adds two that cover every spelling. In one test, this raised the
  Facebook results from 15 to 31, and the ones that state the correct size from 2 to 7.
- **A saved search is used again for a day**, for each site, if the options are the same.
  With another wording, only that wording is fetched.
- **A repeated search shows what changed.** The script compares the results with the
  saved search for the same item. It marks listings that it did not see before, and lower totals
  with shipping. It says when the options were different. Results vary between searches, so the file keeps every listing that it saw.
- **No details are fetched until the user picks an item.** A search and a sold-price lookup
  use three requests, or five with two more wordings. The free plan has 100 a month.
- **Alerts stay with the sites.** The skill gives the filters, and the user saves the alert.

## Consequences

- eBay items near the user are not marked as local.
- The first list relies on the title and the stated condition. `evaluate-listing` checks more.
- The Facebook terms risk in ADR 0015 applies to searches too.
- `finds/` contains the search area. Git ignores it in this repository, but not in the
  folders of users.
