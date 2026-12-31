---
name: ebay-draft
description: Turn a generated listing into an eBay draft through a Seller Hub draft upload (CSV), using the eBay MCP for category, specifics and photos when it is installed. Use when the user wants to push a listing to eBay, create an eBay draft, or upload drafts in bulk. Never publishes.
---

# eBay Draft

Write a draft upload file from one or more listing files. The seller uploads it and publishes from Seller Hub.

## When to use

After `/marketplace:create-listing` has written an eBay block, or when the user has `*-Listing.md` files to send to eBay. Facebook Marketplace has no equivalent; that copy is always pasted by hand.

## Required inputs

- **Listing file(s)** with an eBay section. In a translated file, the hidden data line names its heading. If the section is missing, run `/marketplace:create-listing` with `--platforms=ebay` first.
- **eBay category ID** for each item (a number).
- **Draft template**, outside the US: the user downloads it from their own Seller Hub (Reports > Uploads). Add it with `--template <file>`: it names the eBay site and the currency. This was not tested outside the US, so ask the user to check the first draft. Pass on a `NOTE` about another country.

## Process

Run each script as its own command, so saved permissions match. Open files with Read.

### 1. Get the category ID

- **eBay MCP available** (any `ebay_` tool): call `ebay_get_category_suggestions` with the title.
- **Otherwise:** propose an ID and say it needs checking. The seller can confirm it when they complete the draft.

### 2. Improve the listing with the MCP, if available

- Call `ebay_get_item_aspects_for_category`. Add required specifics that the listing lacks when you know the value. Ask for the rest.
- Offer to upload the photos with `ebay_create_image_from_file({filePath})`, in the recommended order. This sends the user's photos to eBay, so wait for a yes. Keep the returned URLs.

Without the MCP, skip this step. The seller adds photos and specifics while completing the draft.

### 3. Confirm

Show the title, price, quantity, category and photo count for each item. Continue on a yes.

### 4. Write the file

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/ebay-draft-csv.js <Item-Listing.md>=<category id> [more...] --out ebay-drafts.csv
```

Add `--photos <url,url>` for uploaded photos (one listing per run). Add `--template <file>` if the user has the draft template from Seller Hub; its columns win over the built-in ones. If the script reports an unfinished value, fix the listing and run it again.

### 5. Hand over

Tell the user:

1. Open Seller Hub > Reports > Uploads and upload `ebay-drafts.csv`.
2. Open the drafts at https://www.ebay.com/sh/lst/drafts, or in Seller Hub on the eBay site of the template.
3. Check the category, add photos and item specifics, set shipping, then publish.

List the item specifics from the listing, because the draft file doesn't carry them.

## Verification

- Every row uses the `Draft` action, and you did not call `ebay_create_offer` or `ebay_publish_offer`. An API offer stays invisible in Seller Hub until it is published, so the seller could not review it.
- The user confirmed the details before the file was written and before any photo was uploaded.
- You opened no eBay page in a browser.
- The user has the file path and the three steps.
