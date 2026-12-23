# Facebook Marketplace

## Aliases
`fb`, `fb-marketplace`, `facebook`, `facebook-marketplace`

## Format rules
- **Title**: under 100 characters, readable, no emojis or all caps.
- **Body**: conversational, 3–6 features.
- **Posting**: the user pastes it. Facebook has no public API for personal listings.

## Block template

```markdown
## Facebook Marketplace Listing

**Title:** {MAKE} {MODEL} – {COLOR} ({MODEL_NUMBER}) | {KEY_DIFFERENTIATOR}

**Price:** ${FINAL_PRICE}

**Body:**
> {ONE_SENTENCE_VALUE_HOOK}
>
{AVAILABILITY_NOTE}> **Condition:** {HONEST_CONDITION_SUMMARY}
>
{KNOWN_ISSUES_SECTION}{INCLUDES_SECTION}> **Features:**
{FEATURES_BULLETS}
>
> {RETAIL_CALLOUT}{HOME_FACTS} Local pickup only — {LOCATION}. {PICKUP_TERMS}
```

## Generation rules
- Known issues header: `> **Known issues — please read before messaging:**`
- Leave a missing model number or differentiator out of the title, with its punctuation.
