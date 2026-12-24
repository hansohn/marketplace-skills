# Sold prices

The skills fetch eBay sold prices from [CompSniper](https://compsniper.com/pricing), a
third-party service that is not affiliated with eBay. The [Quick Start](../README.md#quick-start)
shows how to set the key.

- Each item uses one search. The free plan has 100 a month.
- Results are saved to `./comps/` and reused for 90 days.
- Only the item name is sent.
- An environment variable with the same name wins over the settings file.
- Do not keep the key in a listing folder or in this repo.

[ADR 0012](adr/0012-sold-prices-from-compsniper.md) explains the trade-offs.

## Fetch prices without a listing

Run this from a clone of the repo:

```bash
node scripts/sold-comps.js "Strider 12 Sport"             # one item
node scripts/sold-comps.js examples/garage/inventory.csv  # every row
```

## Copy the eBay page yourself

Add `--copy` to work without a key. The script opens the search in your browser. Sign in,
copy the page and press Enter.

For rare or valuable items, copy a Product Research page from Seller Hub instead. It covers
three years and shows real Best Offer prices.

## Use another service

Add a file to [`scripts/providers`](../scripts/providers/index.js). See
[ADR 0013](adr/0013-price-providers-and-key-file.md).
