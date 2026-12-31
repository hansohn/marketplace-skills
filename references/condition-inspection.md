# Condition inspection

How to check an item for sale from its photos and text. Used by `condition-inspector`.

## Look

1. Make small copies with `node ${CLAUDE_PLUGIN_ROOT}/scripts/thumbs.js "<photo folder>"`, and `Read` them all in one message.
2. Open the original of any photo with wear, a label, a serial number or small text.
3. Compare the photos with each other, then with the text.

## Check

- **Same item?** Color, model, parts and background agree across the photos. Stock photos, or photos of different units, are a warning.
- **Right model?** Read the label, plate or logo. Name the size or generation only if it shows.
- **Complete?** Compare with what the product normally includes. Name each missing part.
- **Wear:** cracks, rust, tears, stains, dents, frayed cords, bent parts, repairs.
- **Working?** What shows that it works: a lit display, a running motor, a level reading.
- **Claims:** list each claim in the text, and whether a photo supports it.
- **Safety parts:** harness, brakes, guards, cords, batteries, locks.

## Grade

Choose the best grade that the evidence supports: New, Open Box, Used (Like New), Used (Good), Used (Fair) or For parts. If the photos are too few to grade, write "not enough evidence".

- **New**: a photo shows the sealed box or packaging, or the original tags. If the seller says "new" and no photo shows
  that, ask for such a photo.
- **Open Box**: opened, but never used.
- **Used (Like New)**: used, in excellent condition.

## Condition report

```markdown
## Condition Report

**Seller's grade:** {as stated} · **Grade the evidence supports:** {grade}, {reason}

**Seen in photos**
- {finding} ({file})

**Claimed, not shown**
- {claim}

**Missing or unclear**
- {part or view}

**Warning signs**
- {mismatch or stock photo, or "none seen"}

**Ask the seller**
1. {up to 5 questions, the most important first}

**Check in person**
- {test or part to check}
```
