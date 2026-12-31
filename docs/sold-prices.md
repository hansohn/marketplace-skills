# Sold prices

The skills fetch eBay sold prices from [CompSniper](https://compsniper.com/pricing), a
third-party service that is not affiliated with eBay. The [Quick Start](../README.md#quick-start)
shows how to set the key.

- Each item uses one search. The free plan has 100 a month.
- Results are saved to `./comps/` and reused for 90 days.
- The search is for used items. For a new, unopened one, add `--new`. In a CSV, a row with the condition New does this by itself.
  These sales are saved as `strider-12-sport.new.json`.
- If prices are saved under a similar name, a search for one item lists those files and fetches
  nothing. Add `--refresh` to fetch anyway.
- Only the item name and the eBay site are sent, and the point and radius if you add `--near` (see [Other countries](#other-countries)).
- An environment variable with the same name wins over the settings file.
- Do not keep the key in a listing folder or in this repo.

[ADR 0012](adr/0012-sold-prices-from-compsniper.md) explains the trade-offs.

## Fetch prices without a listing

Clone the repo, then run the script from the folder that holds your listings. It saves to
`./comps/` there, where the skills look for prices.

```bash
cd ~/my-listings
node /path/to/marketplace-skills/scripts/sold-comps.js "Strider 12 Sport"  # one item
node /path/to/marketplace-skills/scripts/sold-comps.js inventory.csv       # every row
```

## Other countries

The prices come from the eBay site of your country, in its currency. The first output line names the
country. Add `--country GB`, with any two-letter code, if it is wrong.

- CompSniper covers eBay in the US, UK, Canada, Australia, Germany, France, Italy and Spain.
- Elsewhere, add `--near` with the latitude and longitude of a town, and `--radius` if 100 km is not right.
  The script then saves Facebook listings near there that are marked as sold. Their price is the last asking price, so the
  confidence is low. The point is sent to CompSniper, and is not saved. Without it, the skills search the web.
- For Canada and Spain, the results can include sellers abroad. Look for high shipping prices.
- Each country has its own files, such as `strider-12-sport.gb.json`. Files without a country code are from the US.

## Copy the eBay page yourself

Add `--copy` to the same command to work without a key. The script opens the search in your browser. Sign in,
copy the page and press Enter. Pages of ebay.com are saved as a table. Pages of other eBay sites are
saved as text, and Claude reads them.

For rare or valuable items, copy a Product Research page from Seller Hub instead. It covers
three years and shows real Best Offer prices. It is saved as text too.

## Use another service

Add a file to [`scripts/providers`](../scripts/providers/index.js). See
[ADR 0013](adr/0013-price-providers-and-key-file.md).
