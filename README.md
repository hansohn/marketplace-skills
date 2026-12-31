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

Give the plugin something to sell, and it writes the listing and drafts your replies to buyers. Tell it what you
want to buy, and it finds listings, checks them and recommends an offer.

## Highlights

- **Listings for two platforms** // A file with a price, a photo order and copy for Facebook Marketplace, eBay or both
- **Prices from real sales** // Uses eBay sold prices where there are any, and says how sure it is
- **Search and checks for buyers** // Searches Facebook near you and eBay anywhere in your country, then checks price, condition and recalls
- **Offers from a formula** // An opening offer, a target and a maximum to buy, and counteroffers to sell
- **You stay in control** // Never posts, sends a message, makes an offer or pays

## Prerequisites

- [Claude Code](https://code.claude.com/docs) and [Node.js](https://nodejs.org/) 24 or later
- Recommended: a free [CompSniper](https://compsniper.com) API key, for eBay sold prices, searches and listing links.
  Without it, prices come from web search with low confidence, and you paste the listings to check
- Optional: macOS or ImageMagick, for HEIC photos

## Quick Start

1. Install the plugin inside Claude Code. It asks for your [settings](#settings), which are all optional.

   ```text
   /plugin marketplace add hansohn/marketplace-skills
   /plugin install marketplace@marketplace-skills
   ```

2. Create a private file for your CompSniper key, then open it in an editor and add `COMPSNIPER_API_KEY=your-key`.

   ```bash
   mkdir -p ~/.config/marketplace-skills
   touch ~/.config/marketplace-skills/.env
   chmod 600 ~/.config/marketplace-skills/.env
   ```

3. Sell or buy something:

   ```text
   /marketplace:create-listing "Strider 12 Sport Balance Bike"
   /marketplace:find-listings Strider 12 Sport --near="Phoenix, AZ" --max-price=80
   ```

See [`examples/`](examples/) for sample output.

## Usage

You can also ask in your own words, such as "is this stroller worth $300?".

| Command | What it does |
|---|---|
| **Sell** | |
| `/marketplace:create-listing <item or CSV>` | Writes a listing file with price, copy and photo order. See the [CSV columns](examples/README.md#csv-columns) |
| `/marketplace:comps <item>` | Prices an item only |
| `/marketplace:curate-photos <folder>` | Orders photos and lists the ones to skip |
| `/marketplace:ebay-draft` | Turns listings with eBay copy (`--platforms=fb,ebay`) into a draft file that you upload in Seller Hub |
| `/marketplace:answer-buyer <message>` | Drafts a reply, with a counteroffer or a scam warning if needed |
| **Buy** | |
| `/marketplace:find-listings <item> --near=<town>` | Finds and ranks used items. Run it again to see what is new |
| `/marketplace:evaluate-listing <link, text or screenshots>` | Checks an item and recommends an offer |

Good to know:

- **Prices are estimates.** Check them against the sales in the report. New, unopened items are priced only from sales of new ones.
- **The free CompSniper plan has 100 requests a month.** See [what uses one](docs/sold-prices.md#requests).
- **A recall search that finds nothing does not prove that an item is safe.**
- **Vehicles** and other items with an ownership title are not covered.
- **Outside the US,** currency and language follow your country. eBay sold prices cover the UK, Canada, Australia,
  Germany, France, Italy and Spain. Prices elsewhere have low confidence. See [other countries](docs/sold-prices.md#other-countries).
  No native speaker has checked the translations.
- **CompSniper is a third-party service,** and Facebook's terms restrict automated data collection. To avoid that
  collection, paste text or screenshots of a listing. See [ADR 0015](docs/adr/0015-offer-math-and-listing-evaluation.md).

## Configuration

### Settings

Set these once and every project uses them. Change them with `/config`. Claude Code saves them in
`~/.claude/settings.json`, under `pluginConfigs`.

| Setting | Used for | Example | When empty |
|---|---|---|---|
| Pickup location | Shown in your listings | `Phoenix, AZ 85016` | You are asked |
| Country | Currency, distance unit and eBay site | `GB` | Detected from your location or time zone |
| Language of listings | The text of your listings | `de` | The language of your country |
| Platforms | Which copy to write | `fb,ebay` | Facebook only |
| Home facts | Added to every listing | `Smoke-free, pet-free home.` | Nothing is added |
| Pickup terms | Added to Facebook listings | `Venmo or Zelle at pickup. No holds.` | Nothing is added |
| Search area | Facebook searches near you, and prices where eBay is not covered | `Leeds, UK` | You are asked |
| Search radius | Facebook searches only | `40km` | 25 miles or 40 km |

There is no currency setting, because the country sets it.
The coordinates of your search area are sent to CompSniper.

To change a setting for one run of `create-listing`, add `--location`, `--country`, `--lang` or `--platforms`. For
`find-listings`, add `--near`, `--radius` or `--country`.

### API key

The key goes in `~/.config/marketplace-skills/.env`, or in `$XDG_CONFIG_HOME/marketplace-skills/.env` if you set
that variable. This file is only for the scripts: the settings above have no effect in it.

| Variable | Used for |
|---|---|
| `COMPSNIPER_API_KEY` | Sold prices, searches and listing links |
| `SOLD_PRICE_PROVIDER` | The price service. `compsniper` is the default and the only one now |

An environment variable with the same name wins over the file.

More: [sold prices](docs/sold-prices.md) and the optional [eBay MCP server](docs/ebay-mcp.md).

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
