<div align="center">
  <h1>marketplace-skills</h1>
  <p>Claude Code plugin for buying and selling secondhand items on Facebook Marketplace and eBay.</p>
  <p>
    <!-- CI -->
    <a href="https://github.com/hansohn/marketplace-skills/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/hansohn/marketplace-skills/ci.yml?branch=main&label=CI&style=for-the-badge"></a>
    <!-- Tag -->
    <a href="https://github.com/hansohn/marketplace-skills/tags"><img alt="Tag" src="https://img.shields.io/github/v/tag/hansohn/marketplace-skills?sort=semver&style=for-the-badge"></a>
    <!-- License -->
    <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/hansohn/marketplace-skills?style=for-the-badge"></a>
  </p>
  <p>
    <a href="#quick-start">Quick Start</a> •
    <a href="#usage">Usage</a> •
    <a href="#configuration">Configuration</a> •
    <a href="#development">Development</a> •
    <a href="#contributing">Contributing</a>
  </p>
</div>

## Overview

**To sell,** give the plugin an item name or a CSV of items. It writes one listing file
per item with pricing analysis, listing copy for each platform and a recommended
photo order. You review the file and post it yourself. When a buyer writes, it drafts
your reply and works out a counteroffer.

**To buy,** tell it what you want, or give it a listing. It searches Facebook near you and
eBay, checks the price, condition and recalls, then
recommends an offer. You write to the seller and pay.

## Highlights

- **Evidence-based pricing** // List and drop prices come from sold prices and a fixed formula, never a guess
- **One item, two platforms** // Facebook Marketplace and eBay copy from the same facts
- **Honest condition notes** // Known defects are disclosed in the copy and shown in the photo order
- **Photo ordering** // Picks the main photo and says which ones to skip
- **Offers with a limit** // An opening offer, a target and a maximum from real sales and a fixed formula
- **Counteroffers with a floor** // You set your lowest price, and the first reply does not give it away
- **Safer handovers** // Advises digital payment on the spot, after the item is checked, and never in advance
- **You stay in control** // The plugin never posts a listing, sends a message, makes an offer or pays

## Prerequisites

- [Claude Code](https://code.claude.com/docs)
- [Node.js](https://nodejs.org/) 24 or later
- Optional: a free [CompSniper](https://compsniper.com) API key for eBay sold prices and listing links. Without it, prices come from web search with low confidence, and you paste the listings you want to check
- Optional: macOS or ImageMagick, to read HEIC photos and make smaller copies

## Quick Start

1. Install the plugin inside Claude Code:

   ```text
   /plugin marketplace add hansohn/marketplace-skills
   /plugin install marketplace@marketplace-skills
   ```

2. Optional: create a private file for your CompSniper key.

   ```bash
   mkdir -p ~/.config/marketplace-skills
   touch ~/.config/marketplace-skills/.env
   chmod 600 ~/.config/marketplace-skills/.env
   ```

   Open it in an editor and add `COMPSNIPER_API_KEY=your-key`.

3. Write a listing:

   ```text
   /marketplace:create-listing "Strider 12 Sport Balance Bike"
   ```

   Or find and check something you want to buy:

   ```text
   /marketplace:find-listings Strider 12 Sport --near="Phoenix, AZ" --max-price=80
   /marketplace:evaluate-listing https://www.facebook.com/marketplace/item/<number>/
   ```

See [`examples/`](examples/) for sample output: a listing to sell an item, and a shortlist and an evaluation to buy one.

## Usage

| Command | What it does |
|---|---|
| `/marketplace:create-listing <item or CSV>` | Writes one listing file per item. It runs `comps` and `curate-photos` for you |
| `/marketplace:comps <item>` | Prices an item from sold prices |
| `/marketplace:curate-photos <folder>` | Orders a folder of photos and lists the ones to skip |
| `/marketplace:ebay-draft` | Turns finished listings into a draft file that you upload in Seller Hub |
| `/marketplace:answer-buyer <message>` | Drafts your reply to a buyer, says whether to accept, counter or hold, and flags scams |
| `/marketplace:find-listings <item> --near=<town>` | Finds used items for sale and ranks them by price against real sales. Run it again to see what is new |
| `/marketplace:evaluate-listing <link, text or screenshots>` | Checks an item you want to buy, asks about known faults of the model and recommends an offer |

- **Many items:** pass a CSV. See the [columns](examples/README.md#csv-columns).
- **Facebook:** paste the copy yourself. Facebook has no public API for Marketplace listings.
- **Buying:** vehicles and other items with an ownership title are not covered. Your distance limit applies to Facebook only, so eBay results can be anywhere in the country.
- **New, unopened items:** these get a price only from three or more sales of new ones. With fewer, you see those sales and the retail price, but no value or offer. "Like new" counts as used.
- **Search cost:** each site uses one CompSniper request, and so does each sold-price lookup and each listing link that you check. Sold prices are reused for 90 days. Sellers spell names differently ("Snap-on tool box", "Snapon toolbox"), so the plugin can also search Facebook for other spellings. Each one uses one more request.
- **Other countries:** the plugin detects your country from your locations or time zone, and uses its currency, distance unit and eBay site. Each result names the country. To change it for one run, add `--country=GB`. Prices are never converted.
- **Other languages:** a listing is in the language of your country, and a reply is in the language of the buyer. To change it, add `--lang=fr`. Reports are in the language that you write in, but a short command with `--lang` can get its report in that language too. No native speaker has checked the wording, so read a listing before you post it.
- **More options:** [sold prices](docs/sold-prices.md) and the [eBay MCP server](docs/ebay-mcp.md).

> [!NOTE]
> Prices are estimates from eBay sales. Check them against the sales table in the listing file. Prices are compared
> without shipping, so a sale with free shipping usually counts for less than the table shows.
> Retail prices come from web search. Claude Code describes its web search as US-only. If you don't have it,
> the web searches for prices, recalls and known faults don't work either.
> A recall search that finds nothing does not prove that an item is safe. Outside the US, recalls come from a web
> search, and you get a link to the official site to check.
>
> CompSniper is a third-party service. Facebook's terms restrict automated data collection.
> See [ADR 0015](docs/adr/0015-offer-math-and-listing-evaluation.md). Pasted text and screenshots avoid it.

### Where sold prices come from

| Country | Sold prices |
|---|---|
| US, UK, Australia, Germany, France, Italy | eBay sales in that country |
| Canada, Spain | eBay sales on that country's site, which can include sellers abroad |
| All others | Last asking prices of Facebook listings marked as sold, or a web search. Both have low confidence |

Facebook search works in any country that has Marketplace. eBay drafts outside the US need the
draft template from your own Seller Hub, and are not tested.

## Configuration

Claude Code asks for these settings when you enable the plugin. Change them later
with `/config`. Each one is optional.

| Setting | Used for | When empty |
|---|---|---|
| Pickup location | `City, ST ZIP` in every listing, or a town and postcode outside the US | You are asked once per run |
| Country | A two-letter code such as `GB`, for the currency, the distance unit and the eBay site | Detected from your locations or time zone |
| Language of listings | A language code such as `de` or `fr` | The language of your country |
| Platforms | Which copy to write: `fb`, `ebay` or `fb,ebay` | Facebook only |
| Home facts | A sentence such as "Smoke-free, pet-free home." | Nothing is added |
| Pickup terms | A Facebook sentence such as "Venmo or Zelle at pickup. No holds." | Nothing is added |
| Search area | A town such as "Phoenix, AZ" or "Leeds, UK", for Facebook searches, and for prices in countries without covered eBay sales. Its coordinates are sent to CompSniper | You are asked |
| Search radius | How far to look on Facebook, for example `25mi` or `40km` | 25 miles, or 40 km where distances are in km |

`--location`, `--platforms`, `--country` and `--lang` replace the settings for one run. For `find-listings`, so do `--near` and `--radius`. The CSV `Platforms`
column replaces them for one row.

## Development

```bash
make help              # list targets
make lint              # run yamllint, actionlint, zizmor and the skill checks
make test              # run unit tests
claude --plugin-dir .  # load your working copy
```

[`CLAUDE.md`](CLAUDE.md) describes the structure, the conventions and how to add a platform.
[`docs/adr/`](docs/adr/) records the reasons for design decisions.

## Security

To report a vulnerability, see the [Security Policy](https://github.com/hansohn/.github/blob/HEAD/SECURITY.md).
Do not open a public issue.

## Contributing

Contributions are welcome. See the [Contributing Guide](https://github.com/hansohn/.github/blob/HEAD/CONTRIBUTING.md)
for the full workflow.

- Report bugs via [Bug Reports](https://github.com/hansohn/marketplace-skills/issues/new?template=bug-report.yml)
- Request features via [Feature Requests](https://github.com/hansohn/marketplace-skills/issues/new?template=feature-request.yml)
- Ask for help via [Support Requests](https://github.com/hansohn/marketplace-skills/issues/new?template=support-request.yml)
- Follow the [Code of Conduct](https://github.com/hansohn/.github/blob/HEAD/CODE_OF_CONDUCT.md)

## License

MIT. See [LICENSE](LICENSE).
