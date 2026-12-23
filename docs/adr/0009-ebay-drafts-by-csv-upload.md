# 0009 — Create eBay drafts with a Seller Hub upload, not the API

**Status:** Accepted

## Context

`ebay-draft` created an inventory item and an unpublished offer through an eBay MCP
server. The user was then told to review it in Seller Hub. That did not work:

- eBay staff state on the developer forum that "eBay does not provide an API to create
  draft listings in Seller Hub". An unpublished offer is not visible there.
- The skill called `ebay_create_inventory_item`, which the MCP server does not have.
- It needed developer credentials, business policies and an inventory location.

Seller Hub accepts a draft upload file under Reports > Uploads.

## Decision

- `scripts/ebay-draft-csv.js` writes that file from the listing. It needs no credentials.
- The eBay MCP is optional. It supplies the category ID, required specifics and photo URLs.
- The skill never creates or publishes an offer.

## Consequences

- Works for every seller with Seller Hub. The seller does one upload.
- The built-in columns come from eBay's draft template, version 0.0.2, as five public
  projects reproduce it. We have not tested an upload. `--template` accepts a freshly
  downloaded template if eBay changes the columns.
- The draft file carries no item specifics or condition description. The condition text
  goes into the description, and the skill lists the specifics for the seller.
