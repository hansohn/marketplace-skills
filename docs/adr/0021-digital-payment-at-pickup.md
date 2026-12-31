# 0021 — Recommend digital payment at the handover, and treat it as final

**Status:** Accepted. Changes the payment advice of [0015](0015-offer-math-and-listing-evaluation.md) and [0017](0017-answer-buyers.md).

## Context

The skills recommended cash for a pickup. A buyer who carries cash to meet a stranger can be robbed. The skills also
said nothing about when to pay, or how a seller knows that the money arrived.

Provider pages, read in December 2026, show that a digital payment seldom gives a way back after a pickup:

| Method | After a pickup |
|---|---|
| Venmo | [Items collected in person are excluded](https://venmo.com/legal/purchase-protection-eligibility) |
| Zelle | [Payments cannot be reversed](https://www.zelle.com/faq) |
| Apple Cash | [Can be cancelled only until it is accepted](https://support.apple.com/en-us/105013) |
| UK bank transfer | [Civil disputes are not covered](https://www.financial-ombudsman.org.uk/businesses/complaints-deal/fraud-scams/app-fraud-scams-involving-authorised-payments), fraud can be |
| Interac e-Transfer | [No reversal after the deposit](https://www.interac.ca/en/faq.html) |
| PayPal Goods and Services | No claim for "not received". A claim for "not as described" [may be possible](https://www.paypal.com/us/webapps/mpp/ua/buyer-protection) |
| eBay checkout | [Pickups are covered](https://www.ebay.com/help/buying/shipping-delivery/changing-delivery-address-method/buying-local-pickup?id=4056) |

## Decision

- **Digital payment is the default for a pickup.** Cash is the exception.
- **The buyer pays after checking the item, with the item present.** The seller hands it over when the money shows in
  their own app.
- **A seller who takes only cash gets a question, and the buyer a warning.** The message asks if a digital payment is
  possible. Cash only is not a scam sign, because many honest sellers prefer it.
- **The skills treat each payment at a pickup as final** and rank no app by its protection. The PayPal exception is
  uncertain, so the user must not rely on it.
- **eBay items stay in eBay's checkout.** eBay covers nothing that is paid outside it.
- **`references/payment.md` holds the rules** for both skills.

## Limits

- The PayPal page was read only as search excerpts. The rules of PayID, Swish, TWINT, Bizum, Wero, Vipps MobilePay and
  UPI were not confirmed. The skills therefore claim nothing about them.
- Terms change. Check the pages again before you add a claim about an app.
