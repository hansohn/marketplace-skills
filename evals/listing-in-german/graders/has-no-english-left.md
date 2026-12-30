---
type: regex
pattern: '## (Item Details|Pricing|Recommended)|Retails new|Local pickup only|\*\*(Price|Features|Includes|Known issues)'
match: not_contains
target: {source: file, path: Strider-12-Sport-Listing.md}
---
