#!/usr/bin/env bash
set -euo pipefail
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
mkdir -p comps finds/facebook-456
cat > comps/kitchenaid-artisan-ksm150.json <<EOF
{
 "format": 2, "query": "KitchenAid Artisan KSM150", "source": "eBay sold listings, copied by the seller",
 "capturedAt": "$now",
 "comps": [
  {
   "id": 1, "url": "https://www.ebay.com/itm/710000001?nordt=true", "date": "Jul 6, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 150, "shipping": 30
  },
  {
   "id": 2, "url": "https://www.ebay.com/itm/710000002?nordt=true", "date": "Jul 7, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 165, "shipping": 35
  },
  {
   "id": 3, "url": "https://www.ebay.com/itm/710000003?nordt=true", "date": "Jul 8, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 140, "shipping": 28
  },
  {
   "id": 4, "url": "https://www.ebay.com/itm/710000004?nordt=true", "date": "Jul 9, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 175, "shipping": 0
  },
  {
   "id": 5, "url": "https://www.ebay.com/itm/710000005?nordt=true", "date": "Jul 10, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 155, "shipping": 32
  },
  {
   "id": 6, "url": "https://www.ebay.com/itm/710000006?nordt=true", "date": "Jul 11, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 160, "shipping": 30
  },
  {
   "id": 7, "url": "https://www.ebay.com/itm/710000007?nordt=true", "date": "Jul 12, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 149, "shipping": 25
  },
  {
   "id": 8, "url": "https://www.ebay.com/itm/710000008?nordt=true", "date": "Jul 13, 2026",
   "title": "KitchenAid Artisan KSM150 5 Quart Tilt-Head Stand Mixer", "condition": "Pre-Owned",
   "group": "used", "price": 170, "shipping": 34
  }
 ]
}
EOF
cat > finds/facebook-456/listing.json <<EOF
{
 "site": "facebook", "id": "456", "url": "https://www.facebook.com/marketplace/item/456/",
 "title": "KitchenAid Artisan KSM150 stand mixer", "price": 150, "condition": "Used - Good", "status": "available",
 "pickup": true, "place": "Phoenix, AZ", "listedAt": "2026-12-20T00:00:00.000Z",
 "description": "KitchenAid Artisan 5 quart, red, about 12 years old. Works great. Comes with bowl, paddle, whisk and dough hook.",
 "photos": [], "photosInListing": 0, "seller": { "joined": "2015" },
 "capturedAt": "$now", "source": "CompSniper"
}
EOF
