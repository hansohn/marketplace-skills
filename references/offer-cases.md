# Special cases for `offer.js`

Used by `evaluate-listing`, step 4. Change the command of step 4 as follows.

## The item or the deal

- **Shipped item**: add `--shipping <charge>`, 0 when free, and `--typical-shipping <typicalShipping from the JSON line>`.
  If that is `null`, leave it out and call the maximum cautious. For pickup, use neither.
- **No offers accepted**: add `--firm`.
- **Resale**: add `--resale --profit <amount> --fees <amount>`: the least profit that the user wants, and the selling
  fees. Ask for them if you don't have them.
- **Repairs**: add `--repairs <amount>` only for a confirmed fault that the grade doesn't cover, with a part price you
  can link or an amount from the user. Else leave it out and say so.

## The seller answered

Run step 4 of the skill again, with `--fair` for the grade that the evidence supports now. Then draft the reply:

- **Photos**: check them as in step 2 of the skill, and leave out `--no-photos`.
- **A price after your offer**: add `--offered <last offer> --counter <their price>`.
- **A price before any offer**: use it as `--asking`.
- **Cash only**: follow `payment.md` in this folder.
