# 0015 — Calculate offers with a formula, and check listings without contacting sellers

**Status:** Accepted. Extends [0007](0007-deterministic-pricing-math.md), [0012](0012-sold-prices-from-compsniper.md) and [0013](0013-price-providers-and-key-file.md) to buying.
Payment advice changed by [0021](0021-digital-payment-at-pickup.md).

## Context

The plugin only helped to sell. A buyer needs a fair value, a condition check and an
offer. A model that picks an offer by feel gives a different number each time, as it did
for list prices before ADR 0007.

A study of eBay Best Offer negotiations ("Sequential Bargaining in the Field", Backus,
Blake, Larsen and Tadelis, 2018 draft) covers over 25 million listings. First offers
average 61% of the list price. Negotiated sales average 73%. Offers that split the
difference are accepted more often.

## Decision

- **`offer.js` calculates every offer.** Fair value is the condition-adjusted median from
  `price.js`. The maximum is the fair value less repairs and travel, capped by the budget.
  For resale it is also less fees and profit.
- **The target is 80% of the asking price, or the maximum if that is lower.** The opening
  offer is 2 × target − asking, so that meeting in the middle lands on the target. That is
  60% of the asking price at most.
- **Two limits.** At 70% of the maximum or less, pay the asking price. If the opening offer
  would be under half of the asking price, skip the item or wait for a price drop.
- **No photos, no offer yet.** If no photo shows the item, `offer.js --no-photos` says "ask first".
  In 4 of 5 trial runs, the model suggested an offer when only its instructions said to ask.
- **Shipping.** Sold prices exclude shipping (ADR 0014). For a shipped item, only the
  charge above the typical one counts against it. A price with free shipping includes that
  charge. For resale, all of the shipping counts.
- **Listings come from the provider**, like sold prices. The script downloads the photos
  from the image servers of Facebook and eBay, because the links expire. It requests no
  Facebook or eBay page.
- **Seller identity is not saved.** The join year and ratings are kept.
- **The plugin never messages a seller, submits an offer or pays.** It drafts text.
- **Recalls** come from the public CPSC API. The API
  matches exact text, so the script tries several spellings of the brand, and the product
  words alone. An empty result is reported as "none found".
- **Known faults of the model** come from one web search, two at most, each with a link that opens. They
  give the buyer a question and a test. They change no number until there is evidence that this
  item has the fault.
- Vehicles and other titled items are out of scope.

## Consequences

- The percentages come from eBay, not from local pickup. They are starting points.
- Local prices can differ from eBay sold prices, which set the fair value.
- **Facebook's terms bar automated collection without permission, and buying data obtained
  from it.** CompSniper collects on the user's behalf and can stop without notice. Pasted
  text and screenshots avoid it.
- Seller text is saved as written, so it can contain personal details. `finds/` is ignored
  by Git in this repository.
- A listing link costs one request, and a new sold-price search costs one more.
