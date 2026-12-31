# Commands

What each command does, with an example and its arguments. You can also ask in your own words.

The arguments that start with `--` are optional. They change one run and win over your saved
[settings](../README.md#settings).

## Sell

### `create-listing`

Writes a listing file with a price, copy and a photo order. Give it an item or a CSV file. See the
[CSV columns](../examples/README.md#csv-columns).

```text
/marketplace:create-listing "Strider 12 Sport Balance Bike" --platforms=fb,ebay --lang=es
```

- `--platforms=fb,ebay`: sites to write copy for. A `Platforms` value in a CSV row wins. Default: the `platforms` setting.
- `--location="Phoenix, AZ 85016"`: place shown in the listing. Default: the `location` setting.
- `--lang=es`: language of the listing. Default: the `language` setting, else the language of the country.
- `--country=GB`: currency, distance unit and eBay site. Default: the `country` setting.

### `comps`

Prices an item, without a listing.

```text
/marketplace:comps "Strider 12 Sport" --country=GB
```

- `--country=GB`: currency and eBay site. Default: the `country` setting.

### `curate-photos`

Puts the photos in a folder in order, and lists the ones to skip.

```text
/marketplace:curate-photos ./Photos
```

### `ebay-draft`

Turns listing files with eBay copy (`--platforms=fb,ebay`) into a draft file that you upload in Seller Hub.

```text
/marketplace:ebay-draft Strider-12-Sport-Listing.md
```

### `answer-buyer`

Drafts a reply to a buyer's message, with a counteroffer or a scam warning if needed.

```text
/marketplace:answer-buyer "Would you take $40?" --listing=Strider-12-Sport-Listing.md --lowest=55
```

- `--listing=<file>`: listing file of the item that the buyer asks about. Default: the one in the current folder. If
  there are several, Claude asks which one.
- `--lowest=55`: lowest price you accept. The reply never says that you have one. Default: the drop price in the listing file.
- `--lang=es`: language of the reply. Default: the language of the buyer's message.

The plugin has no access to your messages and saves nothing about buyers. Paste one buyer's message, or give a
screenshot, and include any price you already offered them. Then send the reply yourself, in that buyer's chat.

## Buy

### `find-listings`

Finds and ranks used items for sale. Run it again to see what is new.

```text
/marketplace:find-listings Strider 12 Sport --near="Phoenix, AZ" --radius=40mi --max-price=80
```

- `--near="Phoenix, AZ"`: town to search near on Facebook. eBay results can be anywhere in the country. Default: the
  `search_area` setting.
- `--radius=40mi`: distance from that town. Default: the `search_radius` setting.
- `--max-price=80`: the most to pay, including shipping. Default: no limit.
- `--site=fb,ebay`: sites to search. Default: both, where eBay is covered.
- `--country=GB`: currency, distance unit and eBay site. Default: the `country` setting.

### `evaluate-listing`

Checks an item that someone else sells, and recommends an offer. Give it a link, text or screenshots.

```text
/marketplace:evaluate-listing <link> --budget=80
```

- `--budget=80`: the most you want to spend. Default: none.
- `--resale`: says that you plan to resell the item. Default: personal use.
- `--country=GB`: currency and eBay site. Default: the `country` setting.

## Saved settings

Set them with `/plugin configure marketplace@marketplace-skills`. Claude Code saves them for all your projects in `~/.claude/settings.json`, under `pluginConfigs`:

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
