<div align="center">
  <h1>marketplace-skills</h1>
  <p>Claude Code plugin that turns secondhand items into ready-to-post Facebook Marketplace and eBay listings.</p>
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

Give the plugin an item name or a CSV of items. It writes one listing file per
item with pricing analysis, listing copy for each platform and a recommended
photo order. You review the file and post it yourself.

<table align="center">
<tr>
<td align="center"><b>📦&nbsp; Item</b><br><sub>name or CSV row</sub></td>
<td align="center"><b>→</b></td>
<td align="center"><b>🔎&nbsp; comps + photos</b><br><sub>sold prices · ranked order</sub></td>
<td align="center"><b>→</b></td>
<td align="center"><b>📝&nbsp; listing</b><br><sub>your ready-to-post .md file</sub></td>
</tr>
</table>

<div align="center"><sub><i>comps and photos run in parallel · listing writes one file per enabled platform</i></sub></div>

<div align="center"><sub>↳ &nbsp;optionally, <code>/marketplace:ebay-draft</code> writes a draft file to upload in Seller Hub — you publish</sub></div>

## Highlights

- **Evidence-based pricing** // List and drop prices come from sold prices and a fixed formula, never a guess
- **One item, two platforms** // Facebook Marketplace and eBay copy from the same facts
- **Honest condition notes** // Known defects are disclosed in the copy and shown in the photo order
- **Photo ordering** // Picks the main photo and says which ones to skip
- **You publish** // The plugin never posts or publishes a listing

## Prerequisites

- [Claude Code](https://code.claude.com/docs)
- [Node.js](https://nodejs.org/) 24 or later, for the scripts

Other tools are optional:

**Legend:** ✅ works&nbsp; · &nbsp;⚠️ degrades&nbsp; · &nbsp;❌ not possible

| Feature | Requires | Behavior without it |
|---|---|---|
| **Listing copy generation** (core) | Claude Code + Node.js + this plugin | ✅ Always works — item name or CSV in, listing `.md` out |
| **Sold-price comps** | A free [CompSniper](https://compsniper.com) API key, or a page you copy | ⚠️ Falls back to web search with low confidence. With no data at all, says so — **never invents prices** |
| **Photo review & ordering** | JPG, PNG, HEIC or WebP files | ✅ With no photos, gives a shot list instead |
| **Small photo copies** (saves tokens) | macOS `sips`, or ImageMagick | ✅ Reads the originals: slower, same result, but HEIC needs one of these |
| **eBay draft upload** | Seller Hub. The [eBay MCP server](https://github.com/YosefHayim/ebay-mcp) is optional | ✅ Works without the MCP — you add the photos and confirm the category yourself |
| **FB Marketplace posting** | — (no public API exists) | ❌ Never automated. The plugin generates copy; you paste it into Facebook manually |
| **Retail / MSRP lookup** | `WebSearch` (US-only) | ⚠️ Non-US users get weaker retail anchors; comps are `eBay.com` / USD by default |

> [!NOTE]
> **Pricing is an estimate, not an appraisal.** Comps can be noisy — sold-price variance, thin comp sets, or an ambiguous MSRP (the skill surfaces these rather than guessing). Sanity-check the recommended price against the comp table before you list.

## Quick Start

Install the plugin inside Claude Code:

```text
/plugin marketplace add hansohn/marketplace-skills
/plugin install marketplace@marketplace-skills
```

Then price an item and write its listing:

```text
/marketplace:listing "Strider 12 Sport Balance Bike" --location="Phoenix, AZ 85016"
```

See [`examples/garage/`](examples/garage/) for a sample CSV and generated output.

## Usage

| Skill | Invocation | What it does |
|---|---|---|
| **listing** | `/marketplace:listing` | Orchestrator. Reads item details, runs comps + photos, generates one listing-copy section per enabled platform, writes the final `.md`. Optionally chains into `ebay-draft`. |
| **comps** | `/marketplace:comps` | Pricing only. Uses eBay sold prices from CompSniper or a page you copied, with a web-search fallback. |
| **photos** | `/marketplace:photos` | Photo review only. Ranks a folder of product photos (hero first, honest condition shots, detail last) and calls out skips. |
| **ebay-draft** | `/marketplace:ebay-draft` | Writes a draft upload file for Seller Hub from a listing. Never publishes. |

`listing` calls the other skills. Each one also runs on its own.

**Single item**
```text
/marketplace:listing "Strider 12 Sport Balance Bike"
```

**CSV batch** — one listing file per row
```text
/marketplace:listing examples/garage/inventory.csv
```

Expected CSV columns: `Make, Model, Model Number, Color, Year, Condition, Notes, Specifics, Photos, Quantity, MSRP, Asking, Platforms, Expiration`. The identity fields plus `Notes` are normally filled; `Specifics` holds `key: value; key: value` pairs (eBay item specifics); `Quantity` defaults to 1; and `MSRP / Asking / Platforms / Expiration` are optional per-row overrides.

**Sold prices** are fetched for you from [CompSniper](https://compsniper.com/pricing), a
third-party service. Create a free account and an API key, then create a private
settings file:

```bash
mkdir -p ~/.config/marketplace-skills
touch ~/.config/marketplace-skills/.env
chmod 600 ~/.config/marketplace-skills/.env
```

Open the file in an editor and add your key:

```bash
COMPSNIPER_API_KEY=your-key
```

The file works from any folder. An environment variable with the same name wins over it.
Do not keep the key in a listing folder or in this repo.

Each item uses one search (100 a month are free). Results are saved to `./comps/` and
reused for 90 days. Only the item name is sent. CompSniper is not affiliated with eBay.
See [ADR 0012](docs/adr/0012-sold-prices-from-compsniper.md) for the trade-offs. To use
another service, add a file to [`scripts/providers`](scripts/providers/index.js).

You can also fetch prices without making a listing. To copy the
page yourself instead, add `--copy`. The script opens the search in your browser: sign in,
copy the page and press Enter.

```bash
node scripts/sold-comps.js "Strider 12 Sport"             # one item
node scripts/sold-comps.js examples/garage/inventory.csv  # every row
```

> [!TIP]
> For rare or valuable items, copy a Product Research page from Seller Hub
> instead. It covers three years and shows real Best Offer prices.

**Interactive** — the orchestrator asks for item, photos, and location
```text
/marketplace:listing
```

**Standalone sub-skills**
```text
/marketplace:comps "Strider 12 Sport"
/marketplace:photos ./Photos/
/marketplace:ebay-draft            # after a listing has been generated
```

## Configuration

Claude Code asks for these settings when you enable the plugin. Change them later
with `/config`. Each one is optional.

| Setting | Used for | When empty |
|---|---|---|
| Pickup location | `City, ST ZIP` in every listing | You are asked once per run |
| Platforms | Which copy to write: `fb`, `ebay` or `fb,ebay` | Facebook only |
| Home facts | A sentence such as "Smoke-free, pet-free home." | Nothing is added |
| Pickup terms | A Facebook sentence such as "Cash or Venmo. No holds." | Nothing is added |

`--location` and `--platforms` replace the settings for one run. The CSV `Platforms`
column replaces them for one row. The plugin never invents a location.

Accepted names/aliases come from each file's `## Aliases` section in `platforms/`:
- `fb`, `fb-marketplace`, `facebook`, `facebook-marketplace` → Facebook Marketplace
- `ebay` → eBay

<details>
<summary><b>Adding a new platform (no code changes)</b></summary>

<br>

Drop a `platforms/{name}.md` file with these sections:

````markdown
# {Display name}

## Aliases
short-name, alt-name

## Format rules
- Title length, character limits, photo limits, posting method

## Block template
```markdown
## {Display Name} Listing
**Title:** ...
**Body:** ...
```

## Generation rules
- How to fill in the template fields
````

The orchestrator iterates `platforms/*.md` automatically — it picks the new file up with no code change.
</details>

### eBay drafts (optional)

`/marketplace:ebay-draft` writes `ebay-drafts.csv` from your listing files. Upload it
in Seller Hub under Reports > Uploads, then finish each draft and publish it.

The community [eBay MCP server](https://github.com/YosefHayim/ebay-mcp) adds category
lookup, required item specifics and photo upload. It needs Node.js 24 and free
[eBay developer keys](https://developer.ebay.com/my/keys):

```bash
npx -y ebay-mcp login
claude mcp add ebay \
  --env EBAY_ENVIRONMENT=production \
  --env EBAY_MCP_TOOLS=commerce-taxonomy,commerce-media \
  --env EBAY_MCP_MEDIA_DIRS=/absolute/path/to/your/photos \
  -- npx -y ebay-mcp
```

> [!TIP]
> Keep `EBAY_MCP_TOOLS` set. The server loads about 390 tools without it, and the
> two families above hold every tool this plugin uses.

## Development

```bash
make help    # list targets
make lint    # run yamllint, actionlint, zizmor and the skill checks
make test    # run unit tests
```

Load your working copy instead of the installed plugin:

```bash
claude --plugin-dir ~/Code/ai/claude/marketplace-skills
```

```text
.claude-plugin/plugin.json   plugin manifest (name, version, agents)
skills/<name>/SKILL.md        one skill per directory
agents/<name>.md              least-privilege subagent personas
platforms/<name>.md           one file per marketplace format (drives generation)
templates/listing.md          output-file skeleton with {PLACEHOLDER} slots
references/*.md                progressive-disclosure reference (placeholders, pricing method, ambiguity)
scripts/                      zero-dependency validation + eval tooling (CI gates)
examples/garage/              sample CSV + real generated output
docs/adr/                     architecture decision records
docs/trials/                  trial of Facebook's and eBay's own listing tools
```

[`CLAUDE.md`](CLAUDE.md) lists the conventions. [`docs/adr/`](docs/adr/) records the reasons for design decisions.

<details>
<summary><b>Dev permissions (optional, for working on the plugin)</b></summary>

<br>

When you open this repo as a workspace, `.claude/settings.json` can pre-approve the tools the skills use (Bash/Read/Write and web tools) and grant access to the directory your listings live in. That file is personal (it holds an absolute path to your own sales folder) and is gitignored. Copy the tracked template and edit the path:

```bash
cp .claude/settings.example.json .claude/settings.json
# then set additionalDirectories to your own listings/photos folder
```

This only affects developing the plugin — a plugin installed via `--plugin-dir` does not inherit these permissions.
</details>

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
