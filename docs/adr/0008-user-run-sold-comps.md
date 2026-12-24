# 0008 — The user opens eBay pages; a script reads what they copy

**Status:** Superseded by [0011](0011-agent-collects-sold-comps.md). Superseded [0001](0001-scrape-ebay-sold-comps.md).

## Context

ADR 0001 drove a browser against eBay's sold search and accepted the terms risk. Since
then eBay's User Agreement (in force June 28, 2026) names "LLM-driven bots" among the
automated means it prohibits "for any purpose" without permission. Facebook's terms
also prohibit automated data collection without permission. The skill's retry steps
for eBay's security check made this worse.

The official source of sold prices, the Marketplace Insights API, is limited to approved
partners. eBay's partner page says access "cannot be granted upon request".

## Decision

- `scripts/sold-comps.js` opens the search in the user's normal browser. The user copies
  the page. The script reads the clipboard and saves JSON. It makes no request to eBay.
- Copied Product Research pages are accepted too. They are saved as text and read by the
  model, because no real sample was available to build a parser on.
- `price.js` reads the JSON. It leaves out "best offer accepted" rows, because eBay shows
  the asking price there. On the July 2026 Strider page, that was a third of the rows.
- Without a saved page, `comps` uses web search and reports low confidence.

## Consequences

- One manual copy for each item. In return there are no blocked pages and no account risk.
- Comps are reusable, dated files, so a re-run costs no research.
- A person opening and copying a page is our reading of what eBay allows. eBay has not
  confirmed it.
- The parser depends on the wording of eBay's page. When that changes, the script reports
  that it found no listings.
