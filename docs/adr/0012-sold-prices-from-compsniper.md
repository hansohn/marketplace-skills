# 0012 — Get sold prices from the CompSniper API

**Status:** Accepted. Supersedes [0011](0011-agent-collects-sold-comps.md).

## Context

On its first real run, the browser of ADR 0011 got eBay's security check and then its
sign-in page. A person who opened the same filter by hand was asked to sign in too. eBay
now hides sold items from signed-out visitors, and automating a signed-in seller account
is not acceptable.

The owner needs real sold prices with no manual step for each item. eBay's own API for
them is closed to most developers.

## Decision

- `sold-comps.js` gets used sales from the CompSniper API when `COMPSNIPER_API_KEY` is set.
  The clipboard mode of ADR 0008 runs only with `--copy`. The skills fall back to web
  search.
- One search for each item, saved for 90 days, because the free plan has 100 a month.
- The accepted price of a best offer is used when the service knows it. Otherwise the sale
  is left out, because the price shown is the asking price.
- CompSniper's own median is not used. It mixes new and used items. `price.js` calculates
  from the used sales that `comps-researcher` accepts.
- The key is read from the environment and sent only to `api.compsniper.com`.

## Evidence

On December 23, 2026, five of five sales that CompSniper showed for "Strider 12 Sport"
matched eBay's signed-in results in title, condition, price, shipping and date.

## Consequences

- **CompSniper appears to scrape eBay**, and does not say that eBay permits it. The user's
  eBay account is not involved, but the service can stop or change without notice.
- Five sales is a small check. Compare again if prices look wrong.
- `compsniper.js` is the only file that knows the service, so it can be replaced.
