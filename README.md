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

Selling something takes more work than it should: finding a fair price, choosing photos, writing the listing and
answering messages. Buying has its own questions, such as whether the price is fair and what to offer. This plugin helps
with both sides. It does the research and the writing, and leaves the decisions to you.

## Highlights

- **List on multiple platforms** // One file with a price, a photo order and copy for Facebook Marketplace, eBay or both
- **Price recommendations** // Based on eBay sold prices where there are any, with a confidence level
- **Shopping assistant** // Finds used items for sale, then checks the price, condition and recalls
- **Offer strategy** // What to offer and the most to pay when you buy, and how to counter when you sell
- **Human in the loop** // You post, send, offer and pay. The plugin never does

## Prerequisites

- [Claude Code](https://code.claude.com/docs) and [Node.js](https://nodejs.org/) 24 or later
- Recommended: a free [CompSniper](https://compsniper.com) API key, for eBay sold prices, searches and listing links.
  Without it, prices come from web search with low confidence, and you paste the listings to check
- Optional: HEIC photo support. macOS has it built in. On other systems, install [ImageMagick](https://imagemagick.org/) with HEIC support

## Quick Start

1. Install the plugin inside Claude Code:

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

3. Optional: save your location and other [settings](#settings), then restart Claude Code.

   ```text
   /plugin configure marketplace@marketplace-skills
   ```

4. Sell or buy something:

   ```text
   /marketplace:create-listing "Strider 12 Sport Balance Bike"
   /marketplace:find-listings Strider 12 Sport --near="Phoenix, AZ" --max-price=80
   ```

See [examples](examples/) for sample output.

## Usage

The skills understand natural language. Describe what you want, and Claude picks the right skill:

- "Write a listing for my Strider 12 Sport. The photos are in ./Photos."
- "Find me a used Strider 12 Sport near Phoenix for under $80."
- "Is this stroller worth $300?"

To choose the skill yourself or to add [arguments](#arguments), use its command:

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

### Disclaimer

- **Prices** are estimates. Check them against the sales in the report.
- **Recalls** can be missed. A search that finds nothing does not prove that an item is safe.
- **Facebook listings** are collected by CompSniper, a third-party service, and Facebook's terms restrict automated
  collection. To check a listing without that, paste its text or screenshots. See [ADR 0015](docs/adr/0015-offer-math-and-listing-evaluation.md).
- **Vehicles** and other items with an ownership title are not covered.
- **Outside the US**, prices can be less certain. No native speaker has checked the translations. See
  [other countries](docs/sold-prices.md#other-countries).

## Configuration

### Settings

Settings are saved defaults, so you don't have to repeat them. All are optional. Set or change them inside Claude Code,
then restart it:

```text
/plugin configure marketplace@marketplace-skills
```

| Name | Description | Example | Default |
|---|---|---|---|
| **Sell and buy** | | | |
| `country` | Two-letter code. Sets the currency, distance unit and eBay site | `GB` | Detected from your location or time zone |
| **Sell** | | | |
| `location` | Place shown in your listings | `Phoenix, AZ 85016` | You are asked |
| `platforms` | Sites to write copy for: `fb`, `ebay` or both | `fb,ebay` | `fb` |
| `language` | Language code for the text of your listings | `de` | The language of your country |
| `home_facts` | Sentence added to every listing | `Smoke-free, pet-free home.` | Nothing is added |
| `pickup_terms` | Sentence added to Facebook listings | `Venmo or Zelle at pickup. No holds.` | Nothing is added |
| **Buy** | | | |
| `search_area` | Town to search near on Facebook, also used for prices where eBay is not covered. Its coordinates are sent to CompSniper | `Leeds, UK` | You are asked |
| `search_radius` | Distance from the search area, for Facebook searches | `40km` | 25 miles or 40 km |

Claude Code saves them for all your projects in `~/.claude/settings.json`, under `pluginConfigs`:

```json
{
  "pluginConfigs": {
    "marketplace@marketplace-skills": {
      "options": {
        "location": "Phoenix, AZ 85016",
        "platforms": "fb,ebay"
      }
    }
  }
}
```

### Arguments

Add an argument to a command to change one run. It wins over the saved setting. All are optional.

#### `create-listing`

```text
/marketplace:create-listing "Strider 12 Sport Balance Bike" --platforms=fb,ebay --lang=es
```

- `--platforms=fb,ebay`: sites to write copy for. A `Platforms` value in a CSV row wins. Default: the `platforms` setting.
- `--location="Phoenix, AZ 85016"`: place shown in the listing. Default: the `location` setting.
- `--lang=es`: language of the listing. Default: the `language` setting, else the language of the country.
- `--country=GB`: currency, distance unit and eBay site. Default: the `country` setting.

#### `comps`

```text
/marketplace:comps "Strider 12 Sport" --country=GB
```

- `--country=GB`: currency and eBay site. Default: the `country` setting.

#### `answer-buyer`

```text
/marketplace:answer-buyer "Would you take $40?" --listing=Strider-12-Sport-Listing.md --lowest=55
```

- `--listing=<file>`: listing file of the item that the buyer asks about. Default: the one in the current folder. If
  there are several, Claude asks which one.
- `--lowest=55`: lowest price you accept. The reply never says that you have one. Default: the drop price in the listing file.
- `--lang=es`: language of the reply. Default: the language of the buyer's message.

The plugin has no access to your messages and saves nothing about buyers. Paste one buyer's message, or give a
screenshot, and include any price you already offered them. Then send the reply yourself, in that buyer's chat.

#### `find-listings`

```text
/marketplace:find-listings Strider 12 Sport --near="Phoenix, AZ" --radius=40mi --max-price=80
```

- `--near="Phoenix, AZ"`: town to search near on Facebook. eBay results can be anywhere in the country. Default: the
  `search_area` setting.
- `--radius=40mi`: distance from that town. Default: the `search_radius` setting.
- `--max-price=80`: the most to pay, including shipping. Default: no limit.
- `--site=fb,ebay`: sites to search. Default: both, where eBay is covered.
- `--country=GB`: currency, distance unit and eBay site. Default: the `country` setting.

#### `evaluate-listing`

```text
/marketplace:evaluate-listing <link> --budget=80
```

- `--budget=80`: the most you want to spend. Default: none.
- `--resale`: says that you plan to resell the item. Default: personal use.
- `--country=GB`: currency and eBay site. Default: the `country` setting.

### API key

The key goes in `~/.config/marketplace-skills/.env`, or in `$XDG_CONFIG_HOME/marketplace-skills/.env` if you set
that variable. The settings above have no effect in this file.

| Name | Description |
|---|---|
| `COMPSNIPER_API_KEY` | Sold prices, searches and listing links. The free plan has 100 requests a month. See [what uses one](docs/sold-prices.md#requests) |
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
