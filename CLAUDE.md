# marketplace

A Claude Code plugin for buying and selling secondhand items. To sell, it generates a
complete listing file — pricing analysis, listing copy per enabled platform, and
a recommended photo order — from an item name or a CSV row, and can optionally
create an eBay draft. It also drafts replies to buyers. To buy, it finds listings, checks one and recommends an offer.

> **Scope:** this file configures agents working on the plugin **itself**. The
> reusable assets are the skills in `skills/`. The plugin is named `marketplace`
> (in `.claude-plugin/plugin.json`), so its skills are invoked as
> `/marketplace:<skill>`. The on-disk folder and git repo are `marketplace-skills`
> — folder/repo names are intentionally independent of the plugin name.

## Structure

```
.claude-plugin/plugin.json  → plugin manifest (name, version, description)
skills/<name>/SKILL.md       → one skill per directory (create-listing also holds its older evals/)
agents/<name>.md             → least-privilege subagent personas (registered in plugin.json)
platforms/<name>.md          → one file per marketplace format (drives generation)
templates/listing.md         → output file skeleton with {PLACEHOLDER} slots
references/placeholders.md    → how to write the listing copy fields (create-listing step 4)
references/handling-ambiguity.md → how to ask when input is missing or conflicts
references/translation.md      → how to write a listing in another language
references/recalls.md         → where to check recalls outside the US
references/search-again.md    → what is new since an earlier search (find-listings step 1)
references/offer-cases.md     → options of offer.js for special cases (evaluate-listing step 4)
references/payment.md          → how to pay at a pickup or for a shipped item
references/condition-inspection.md → how condition-inspector checks an item for sale
references/pricing-method.md  → comps step 4 deterministic pricing method (backs scripts/price.js)
docs/adr/                     → architecture decision records (why non-obvious calls were made)
docs/commands.md              → each command with an example and its arguments. Update it when a skill's arguments change
docs/sold-prices.md, docs/ebay-mcp.md → user guides for prices and the optional eBay MCP server
docs/trials/                  → native listing tool trial and its decision rule
scripts/providers/            → services for sold prices and listings, one file each (ADR 0013)
scripts/regions.js            → currency, distance unit and eBay site of each country (ADR 0018)
scripts/language.js           → language of a listing, and its labels for the scripts (ADR 0019)
scripts/                      → skill helpers + validation + eval tooling (zero-dependency Node)
examples/                     → sample input and output for buying and selling
evals/cases/<skill>.json      → per-skill routing datasets (run-trigger-evals.js)
evals/<case>/                 → behavior cases for `claude plugin eval`
evals/workspace/              → skill-creator eval run outputs (gitignored)
.claude/settings.json         → personal dev config (untracked; see settings.example.json)
```

## Skills

- **create-listing** — orchestrator. Gathers item details, delegates to `comps` and
  `curate-photos`, renders one copy block per enabled platform, writes
  `{ItemPrefix}-Listing.md`, and offers `ebay-draft`.
- **comps** — pricing research only (eBay sold listings, else web search).
- **curate-photos** — reviews a photo folder, returns a ranked order + condition notes.
- **ebay-draft** — writes a Seller Hub draft upload (CSV) from a listing. The eBay MCP is an optional helper.
- **answer-buyer** — drafts the seller's reply to a buyer. The counteroffer comes from `answer-offer.js`. See ADR 0017.
- **find-listings** — searches Facebook near the user and eBay, and ranks a shortlist. See ADR 0016.
- **evaluate-listing** — checks an item that someone else sells: price (`comps`, purpose `buy`),
  condition (`condition-inspector`), recalls, known faults of the model, then an offer from `offer.js`.

## Conventions

- **Skill anatomy.** Every `SKILL.md` has YAML frontmatter (`name` matching the
  directory, `description` ≤1024 chars stating *what* + *when to use*), then these
  sections in order: **When to use → Required inputs → Process → [Output format] →
  Verification**. The `Verification` section is a checklist of the skill's
  hard invariants (e.g. ebay-draft's "never publish").
- **`skills/` holds only skills.** Every directory under `skills/` must contain a
  `SKILL.md`. Eval outputs, snapshots, and scratch do **not** belong here — that is
  what let the old `listing-workspace/` pollute discovery. `validate-skills.js`
  fails on any non-skill directory here.
- **Plugin-root paths.** `platforms/`, `templates/`, `references/`, and sibling
  skills live at the **plugin root**, not inside a skill folder. Resolve them as
  `${CLAUDE_PLUGIN_ROOT}/platforms/…` etc. A bare `platforms/foo.md` read relative
  to `skills/create-listing/` will 404.
- **Each platform has a format file**, `platforms/<name>.md` (sections: `## Aliases`,
  `## Format rules`, `## Block template`, `## Generation rules`). **Only `fb-marketplace`
  and `ebay` ship.** To add another, also change the scripts that know the two headings
  (`check-listing-file.js`, and `HEADINGS` in `language.js`), the platform names in
  `create-listing`, and the skill descriptions, which claim only what ships.
- **Keep skills small.** Each `SKILL.md` stays under 3,000 tokens, with fixed logic in
  `scripts/`. Measure with `claude plugin details marketplace`.
- **Agents** have a role, limits and a Composition section (called by, input, returns),
  and never call other agents.
- **Descriptions drive routing, not names.** Keep each skill's `description`
  trigger-rich and distinct from its siblings; `validate-skills.js` warns on
  overlap and `run-trigger-evals.js` measures routing.

## Key invariants (enforced in each skill's Verification section)

- **Never auto-publish or auto-post** anywhere. `ebay-draft` writes a
  draft file; the user uploads and publishes it. `create-listing` writes a file; the user posts.
- **Never message a seller or a buyer, submit an offer or pay.** `evaluate-listing` and `answer-buyer` draft text for the user.
- **Offers come from `offer.js`** and counteroffers of a seller from `answer-offer.js`, never from the model. See ADR 0015 and 0017.
- **A draft to a buyer shows only the price that `answer-offer.js` printed for the buyer**, and never says that there is a lowest price.
- **Payment advice comes from `references/payment.md`**: digital, with the item present, and final. Never promise protection for a pickup. See ADR 0021.
- **No seller identity is saved.** Providers drop names, ids and profile links.
- **No surviving placeholders** in a generated listing (`{...}` / `[YOUR_CITY]`).
  `check-listing-file.js` enforces this.
- **No invented seller facts.** Home facts and payment terms come from plugin settings.
- **Sourced pricing only** — every price traces to a sale from the price provider, a page the user
  copied or a linked search result. `comps` never fabricates prices.
- **A new, unopened item is priced only from sales of new ones.** With fewer than three, there is no value, only evidence. See ADR 0022.
- **No automated access to eBay or Facebook pages.** Sold prices come from the price
  provider or a page the user copied. See ADR 0012. Listings for buyers come from the provider or
  the user. Only their photos are downloaded, from the image servers. See ADR 0015.
- **API keys stay in `~/.config/marketplace-skills/.env`** or the environment. Never print,
  copy or commit one. See ADR 0013.
- **Prices are never converted or mixed between currencies.** Write and read amounts with `regions.js`, never with a literal `$`. See ADR 0018.
- **The scripts find values by English labels.** A translated listing maps its labels in the hidden data line. Read a listing file with `inEnglish` from `language.js`. See ADR 0019.
- **Prices of Facebook listings marked as sold are last asking prices.** Never call them sale prices. See ADR 0020.
- **Location resolves to a real user-supplied value**, never a placeholder city. The search area
  is a separate setting, because it is sent to CompSniper.
- **Surface ambiguity with options, never guess.** On missing, conflicting, or
  ambiguous input (location, platform, condition, price, includes, which item),
  state the confusion, give concrete labeled options, and ask — don't invent a
  value or split the difference. See `references/handling-ambiguity.md`.

## Tooling

```bash
make lint                          # yamllint, actionlint, zizmor, skill checks, plugin manifests
make test                          # unit tests (scripts/*-test.js)
node scripts/price.js <prices...>  # resale pricing calculator (used by the comps skill)
node scripts/listing-fields.js <csv> # fixed listing fields for a CSV row
node scripts/check-listing-file.js <md>  # problems in a generated listing
node scripts/ebay-draft-csv.js <md>=<category id>  # Seller Hub draft upload file
node scripts/thumbs.js <dir>        # small photo copies for review
node scripts/score-trial.js <csv>   # native tool trial result
node scripts/sold-comps.js "<item>" [--new] # save sold prices (price provider, or a page the user copies)
node scripts/find-listings.js "<item>" --near <lat,lon> --place <town> # search for items to buy
node scripts/find-listings.js --item <link> # save a listing that someone else sells
node scripts/recalls.js "<brand>" "<product>" # US product recalls
node scripts/offer.js --asking 85 --fair 65 # opening offer, target and maximum
node scripts/answer-offer.js --price 70 --floor 55 --offer 40 # a seller's answer to an offer
```

`make lint` runs `validate-skills.js` (structure), `check-location-leaks.js` (fails on
any real "City, ST ZIP" or UK or Canadian postcode) and `run-trigger-evals.js --min-rank1 80` (routing tripwire).
CI runs the same two targets.

`run-trigger-evals.js` scores each labeled query in `evals/cases/<skill>.json`
against all skill descriptions with a **TF-IDF lexical proxy** — it catches a
description edit that tanks a skill's discriminability; it is *not* a substitute
for real-model routing.

Behavior cases live in `evals/<case>/`. They call the model, so they use plan quota and
are not in CI. Granted shell commands run in
a sandbox. Run the cases before and after a change to a skill or an agent:

```bash
env -u COMPSNIPER_API_KEY XDG_CONFIG_HOME=/nonexistent claude plugin eval . --model sonnet --scaffold --trust-plugin --no-publish \
  --allow-tools Bash Write Edit WebSearch WebFetch
```

`skills/create-listing/evals/` holds the older cases for the skill-creator plugin.

To approve the tools that the skills use while you work on the plugin, copy
`.claude/settings.example.json` to `.claude/settings.json` and set your listings folder.

## Boundaries

- Always run `make lint` and `make test` after editing any `SKILL.md`.
- Never add a directory under `skills/` that isn't a skill.
- Never hardcode a personal path or location in tracked files — `.claude/settings.json`
  is personal and untracked; ship changes via `settings.example.json`. The only location
  string allowed in committed files is the placeholder `Phoenix, AZ 85016`;
  `check-location-leaks.js` scans the whole publishable tree (tracked + untracked-not-ignored)
  and fails on any other `City, ST ZIP`, and on UK and Canadian postcodes. Run it before publishing.
- Never let a skill's copy claim a platform that has no `platforms/<name>.md`.
