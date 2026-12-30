---
name: curate-photos
description: Review a folder of product photos and choose which to use in a listing and in what order. Use when the user asks which photos to use, the best main or hero shot, photo order, or which pictures to skip.
---

# Marketplace Photos

Choose and order the photos for one item. Buyers decide on the first photo, then look for reasons to trust the seller.

## When to use

The user has photos of an item to sell, or `/marketplace:create-listing` needs a photo order.

## Required inputs

- **Photo folder**, default `./Photos/`
- **Filename prefix**, only when several items share the folder. If you can't tell the items apart, ask which one.
- **Known defects** (optional)

## Process

### 1. Make small copies

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/thumbs.js "<photo folder>" [prefix]
```

It prints each original name and a small copy to view, up to 12. Without Node, view the originals, 12 at most.

**No photos:** return the stand-in below and stop.

### 2. Look at every copy

`Read` them all in one message. For each, note the angle, framing, light, visible wear, distractions and near-duplicates.

### 3. Order them

Pick 5–8:

1. **Main photo**: the most attractive shot of the whole item. Good light, clean background, fills the frame. It has to work as a phone thumbnail.
2. **Second attractive angle.**
3. **Whole item from another side**, to show scale.
4. **Condition and detail**: wear, labels and model plate, moving parts, included extras.
5. **Each known defect**, shown clearly. Honest photos prevent lowball offers and no-shows.

Keep close-ups of wear out of positions 1–3. A short set of good photos beats a padded one. If a useful shot is missing, say what to take.

## Output format

If you answer in chat: write headings and text in the language that the user writes in. Keep names, links and amounts as they are. For another skill, use English.

### Block 1

```markdown
## Recommended Photos

| Order | File | Description |
|---|---|---|
| 1 | {original filename} | {what this shot does} |

**Skip:**
- **{original filename}** — {reason}
```

No photos: under the same heading write "No photos were provided. Before posting, take: a three-quarter shot of the whole item, a straight side view, close-ups of included extras, and clear shots of any wear."

### Block 2

One to three sentences of plain text on the condition the photos show: wear, damage, completeness. If they don't show it, say so.

## Verification

- Every file named is an original in the folder, not a small copy.
- Positions 1–3 show the whole item.
- Each known or visible defect has a photo, or you said that one is needed.
- If only some photos were viewed, you said how many.
