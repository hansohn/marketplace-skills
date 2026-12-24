# eBay

## Aliases
`ebay`

## Format rules
- **Title**: 80 characters at most. Start with brand, model and MPN, then search terms. No `–`, `|`, `&`, emojis or filler words.
- **Description**: phones show about the first 200 characters, so lead with what matters.
- **Item specifics**: buyers filter on them, so fill every one you can confirm.
- **Payment**: eBay handles it. Leave out cash and payment apps.
- **Posting**: paste by hand, or use `/marketplace:ebay-draft`.

## Block template

```markdown
## eBay Listing

**Title (≤80 chars):** {MAKE} {MODEL} {MODEL_NUMBER} {COLOR} {YEAR} {KEY_FEATURE_OR_SPEC}

**Price:** ${FINAL_PRICE}

**Category:** {EBAY_CATEGORY_PATH}

**Condition:** {EBAY_CONDITION}

**Item Specifics:**
| Field | Value |
|---|---|
| Brand | {MAKE} |
| Model | {MODEL} |
| MPN | {MODEL_NUMBER} |
| Type | {EBAY_TYPE} |
| Color | {COLOR} |
| Year Manufactured | {YEAR} |{EBAY_EXTRA_SPECIFICS}

**Condition Description:**
> {EBAY_CONDITION_DESCRIPTION}

**Description:**
> {ONE_SENTENCE_VALUE_HOOK}
>
{AVAILABILITY_NOTE}{INCLUDES_SECTION}> **Features:**
{FEATURES_BULLETS}
>
{KNOWN_ISSUES_SECTION}{RETAIL_CALLOUT_BLOCK}> **Shipping & Pickup:** Local pickup available in {LOCATION}. Shipping {EBAY_SHIPPING}.
>
> **Returns:** {EBAY_RETURNS}.
>
> {HOME_FACTS}
```

## Generation rules
- Known issues header: `> **Known issues:**`
- Leave out a specifics row that has no value.
- Facts match the other platforms: condition, extras, features, defects and prices.
