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

<div align="center"><sub>↳ &nbsp;optionally, <code>/marketplace:ebay-draft</code> pushes the eBay portion to your account <b>as a draft</b> — you publish</sub></div>

## Highlights

- **Evidence-based pricing** // List and drop prices come from sold prices and a fixed formula, never a guess
- **One item, two platforms** // Facebook Marketplace and eBay copy from the same facts
- **Honest condition notes** // Known defects are disclosed in the copy and shown in the photo order
- **Photo ordering** // Picks the main photo and says which ones to skip
- **You publish** // The plugin never posts or publishes a listing

## Prerequisites

- [Claude Code](https://code.claude.com/docs)
- [Node.js](https://nodejs.org/) 24 or later, for the pricing script

Other tools are optional:

**Legend:** ✅ works&nbsp; · &nbsp;⚠️ degrades&nbsp; · &nbsp;❌ not possible

| Feature | Requires | Behavior without it |
|---|---|---|
| **Listing copy generation** (core) | Claude Code + this plugin | ✅ Always works — item name or CSV in, listing `.md` out |
| **Sold-price comps** | An eBay page you copy with `sold-comps.js` | ⚠️ Falls back to web search with low confidence. With no data at all, says so — **never invents prices** |
| **Photo review & ordering** | Image files + Read tool | ✅ Cross-platform. With no photos, emits a shot-list stand-in instead of inventing filenames |
| **Photo downscaling** (speed / token saver) | macOS `sips` (or `magick` / `convert`) | ✅ Falls back to reading full-res originals — slower and more tokens, identical result |
| **eBay auto-draft** | [eBay MCP server](https://github.com/YosefHayim/ebay-mcp) + free eBay dev credentials | ⚠️ Skipped — you paste the generated eBay block into Seller Hub yourself |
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
| **comps** | `/marketplace:comps` | Pricing only. Uses sold listings you copied, with a web-search fallback. |
| **photos** | `/marketplace:photos` | Photo review only. Ranks a folder of product photos (hero first, honest condition shots, detail last) and calls out skips. |
| **ebay-draft** | `/marketplace:ebay-draft` | Creates an eBay inventory item + offer **as a draft** via the eBay MCP. Never publishes — you review and publish in Seller Hub. |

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

**Sold prices** — run this in your own terminal first
```bash
node scripts/sold-comps.js "Strider 12 Sport"           # one item
node scripts/sold-comps.js examples/garage/inventory.csv  # every row
```

The script opens the eBay sold search in your browser. Copy the page and press
Enter. It saves the sold prices to `./comps/`, where the skills find them. If you
installed the plugin, `/marketplace:comps` prints the full path to the script. eBay
[prohibits](docs/adr/0008-user-run-sold-comps.md) automated access without
permission, so the plugin never opens eBay itself.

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

### Setting your location

Your city/state/zip appears in every listing (local-pickup footer, comps framing). **No default location ships with the plugin.** Resolution order — most specific wins:

| # | Layer | Example |
|---|---|---|
| 1 | `--location` CLI flag | `--location="Phoenix, AZ 85016"` |
| 2 | User memory | *"Remember my default resale location is Phoenix, AZ 85016"* |
| 3 | Sibling listings | parsed from the footer of other `*-Listing.md` files in the dir |
| 4 | Interactive prompt | asked once per run, offers to save to memory |

> [!IMPORTANT]
> The plugin never substitutes a placeholder city like `[YOUR_CITY]` or `Anytown, USA`. If it can't resolve a real location, it stops with a clear error rather than guessing.

### Platform preference

One listing-copy block is generated per **enabled** platform; disabled platforms produce zero output and zero tokens. Resolution order — most specific wins:

| # | Layer | Use case |
|---|---|---|
| 1 | CSV `Platforms` column | per-row override in a batch |
| 2 | `--platforms=<csv>` flag | per-run override, e.g. `--platforms=fb,ebay` |
| 3 | User memory | stable personal preference |
| 4 | Default `["fb-marketplace"]` | FB is the most universal |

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

If you install the [eBay MCP server](https://github.com/YosefHayim/ebay-mcp), `/marketplace:listing` offers to create the eBay listing as a **draft** via eBay's Sell API — no copy-paste. The orchestrator creates the inventory item + offer; you review and publish from Seller Hub. **Facebook Marketplace has no equivalent — no public API exists for personal Marketplace listings.**

<details>
<summary><b>eBay MCP setup &amp; prerequisites</b></summary>

<br>

```bash
# 1. Get free eBay developer credentials at https://developer.ebay.com/my/keys
# 2. Install the MCP server
npm install -g ebay-mcp
# 3. Run the interactive setup (handles OAuth, writes MCP config to ~/.claude.json)
npm run setup
```

Restart Claude Code after setup.

**eBay-side prerequisites (one-time)** — before any draft can be published in Seller Hub, eBay requires:
- An **inventory location** (your shipping address)
- A **payment policy**, **fulfillment policy**, and **return policy** at [bizpolicy.ebay.com](https://www.bizpolicy.ebay.com/)

If any are missing, `/marketplace:ebay-draft` surfaces a clear error with a link to Seller Hub.

**Photo caveat** — eBay needs publicly accessible image URLs. Since photos are local files in `./Photos/`, the auto-created draft has no images; upload them in Seller Hub before publishing.
</details>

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
references/*.md                progressive-disclosure reference (placeholders, locked fields, ambiguity)
scripts/                      zero-dependency validation + eval tooling (CI gates)
examples/garage/              sample CSV + real generated output
docs/adr/                     architecture decision records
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
