# 0011 — Claude collects eBay sold listings again

**Status:** Superseded by [0012](0012-sold-prices-from-compsniper.md). Superseded [0008](0008-user-run-sold-comps.md) and restored the
approach of [0001](0001-scrape-ebay-sold-comps.md), without its retry steps.

## Context

ADR 0008 made the user copy each sold-listings page. The owner does not accept manual
steps for each item, and needs sold prices, not asking prices. No permitted source gives
sold prices without manual work: the Marketplace Insights API is restricted, and web
search finds mostly asking prices.

## Decision

- Claude opens the sold search with the Playwright MCP and saves the page text to a file.
  `sold-comps.js --file` parses it, so the page text never enters the model's context.
- It opens one page for each item, one at a time, and reuses saved comps for 90 days.
- If eBay shows a security check, Claude stops collecting for the whole run and uses web
  search. It does not retry, warm up a session or work around the check.
- The user can still copy a page by hand. Product Research needs this.
- `comps-researcher` gets no browser tools. The main session collects, because items
  share one browser.
- The pricing fixes of ADR 0008 stay, such as leaving out "best offer accepted" rows.

## Consequences

- **Terms risk is accepted by the owner.** eBay's User Agreement (June 28, 2026) prohibits
  "LLM-driven bots" without permission. eBay can block access or act on an account. The
  README says this, because other people can install the plugin.
- The Playwright browser uses its own profile. Do not sign in to eBay in it.
- Facebook pages are still never opened.
