# Architecture Decision Records

Short records of the non-obvious decisions behind this plugin — the ones a new
contributor (or a future us) would otherwise re-litigate. Each ADR states the
context, the decision, and the trade-off we accepted. They are historical: an ADR
reflects what was true when written; superseding decisions get a new ADR that links
back rather than an edit in place.

ADRs keep the names used when they were written. Later renames:

| Old name | Current name |
|---|---|
| `listing` skill | `create-listing` |
| `photos` skill | `curate-photos` |
| `photo-reviewer` agent | `visual-merchandiser` |
| `check-listing.js` | `check-listing-file.js` |

Format is lightweight — Status / Context / Decision / Consequences.

| # | Decision | Status |
|---|---|---|
| [0001](0001-scrape-ebay-sold-comps.md) | Scrape live eBay sold comps instead of using the eBay API | Superseded by 0008, restored in part by 0011 |
| [0002](0002-deterministic-locked-placeholders.md) | Compute includes / retail / price as locked, deterministic fields | Accepted |
| [0003](0003-least-privilege-subagents.md) | Run the heavy phases as least-privilege subagents | Accepted |
| [0004](0004-zero-dependency-tooling.md) | Keep the scripts/ tooling zero-dependency Node | Accepted |
| [0005](0005-invocation-control-and-tool-grants.md) | Don't disable model-invocation on ebay-draft; don't auto-grant tools | Accepted |
| [0006](0006-location-placeholder-and-leak-guard.md) | One placeholder location, enforced by a pre-publish leak guard | Accepted |
| [0007](0007-deterministic-pricing-math.md) | Deterministic pricing math (Tukey + median + percentile), not eyeballed | Accepted; changed by 0014 and 0022 |
| [0008](0008-user-run-sold-comps.md) | The user opens eBay pages; a script reads what they copy | Superseded by 0011 |
| [0009](0009-ebay-drafts-by-csv-upload.md) | Create eBay drafts with a Seller Hub upload, not the API | Accepted |
| [0010](0010-fixed-fields-and-checks-in-scripts.md) | Compute and check listing fields in scripts; seller facts come from settings | Accepted |
| [0011](0011-agent-collects-sold-comps.md) | Claude collects eBay sold listings again | Superseded by 0012 |
| [0012](0012-sold-prices-from-compsniper.md) | Get sold prices from the CompSniper API | Accepted |
| [0013](0013-price-providers-and-key-file.md) | One file for each price provider, and a private file for its key | Accepted |
| [0014](0014-price-without-shipping.md) | Compare sold prices without shipping | Accepted |
| [0015](0015-offer-math-and-listing-evaluation.md) | Calculate offers with a formula, and check listings without contacting sellers | Accepted; payment advice changed by 0021 |
| [0016](0016-find-listings.md) | Search for items to buy with CompSniper | Accepted |
| [0017](0017-answer-buyers.md) | Calculate a seller's counteroffer with a formula, and keep the lowest price private | Accepted; payment advice changed by 0021 |
| [0018](0018-countries-and-currencies.md) | Detect the country, and never convert a price | Accepted; extended by 0019 and 0020 |
| [0019](0019-listings-in-other-languages.md) | Map translated labels to the English ones | Accepted |
| [0020](0020-prices-and-recalls-in-other-countries.md) | Use last asking prices where eBay sales are not covered | Accepted |
| [0021](0021-digital-payment-at-pickup.md) | Recommend digital payment at the handover, and treat it as final | Accepted |
| [0022](0022-new-items-from-new-sales.md) | Price a new item only from sales of new ones | Accepted |
