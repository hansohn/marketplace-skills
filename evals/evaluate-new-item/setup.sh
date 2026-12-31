#!/usr/bin/env bash
set -euo pipefail
mkdir -p comps
cat > comps/strider-12-sport.json <<'EOF'
{
 "format": 2,
 "query": "Strider 12 Sport",
 "source": "eBay sold listings, copied by the seller",
 "capturedAt": "CAPTURED",
 "comps": [
  {
   "id": 1,
   "url": "https://www.ebay.com/itm/700000001?nordt=true",
   "date": "Jul 20, 2026",
   "title": "12\" Strider Sport Balance Bike REPLACEMENT Seat or Handlebar Clamp 1 CLAMP ONLY",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 15.99,
   "shipping": 0
  },
  {
   "id": 3,
   "url": "https://www.ebay.com/itm/700000003?nordt=true",
   "date": "Jul 20, 2026",
   "title": "Strider Bikes 12\" Classic Bike - Classic Design, Lightweight Construction, Id...",
   "condition": "Brand New",
   "group": "new",
   "price": 109.99,
   "shipping": 0
  },
  {
   "id": 5,
   "url": "https://www.ebay.com/itm/700000005?nordt=true",
   "date": "Jul 18, 2026",
   "title": "Strider 12 Sport Balance Bike for Kids 1-4 Years, Matte Gray (Used)",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 74.99,
   "shipping": 26.67,
   "priceUnknown": "best offer accepted"
  },
  {
   "id": 6,
   "url": "https://www.ebay.com/itm/700000006?nordt=true",
   "date": "Jul 17, 2026",
   "title": "Strider 12 Sport Balance Bike - Pink - Excellent Condition",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 50,
   "shipping": 23.22
  },
  {
   "id": 7,
   "url": "https://www.ebay.com/itm/700000007?nordt=true",
   "date": "Jul 14, 2026",
   "title": "Strider 12 inch Classic Balance Bike - Blue",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 89,
   "shipping": 0
  },
  {
   "id": 17,
   "url": "https://www.ebay.com/itm/700000017?nordt=true",
   "date": "Jul 7, 2026",
   "title": "Strider 12 Sport Balance Bike for Kids 1-4 Years, Red",
   "condition": "Brand New",
   "group": "new",
   "price": 149.99,
   "shipping": 0
  },
  {
   "id": 19,
   "url": "https://www.ebay.com/itm/700000019?nordt=true",
   "date": "Jun 29, 2026",
   "title": "Strider 12 Sport Balance Bike - Pink - Excellent Condition",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 50,
   "shipping": 23.22
  },
  {
   "id": 24,
   "url": "https://www.ebay.com/itm/700000024?nordt=true",
   "date": "Jun 25, 2026",
   "title": "Strider 12 inch Sport Balance Bike Toddler Kid - Blue",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 39,
   "shipping": 39.99,
   "priceUnknown": "best offer accepted"
  },
  {
   "id": 26,
   "url": "https://www.ebay.com/itm/700000026?nordt=true",
   "date": "Jun 20, 2026",
   "title": "Strider 12 Sport Balance Bike for Kids 1-4 Years, Orange",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 79.99,
   "shipping": 21.43
  },
  {
   "id": 32,
   "url": "https://www.ebay.com/itm/700000032?nordt=true",
   "date": "Jun 16, 2026",
   "title": "Strider 12” Sport Balance Bike Green Toddler Kids Push Bike Lightweight",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 49.99,
   "shipping": 61.01
  },
  {
   "id": 35,
   "url": "https://www.ebay.com/itm/700000035?nordt=true",
   "date": "Jun 14, 2026",
   "title": "Strider 12 Sport Balance Bike - Pink",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 59,
   "shipping": 26.9
  },
  {
   "id": 40,
   "url": "https://www.ebay.com/itm/700000040?nordt=true",
   "date": "Jun 9, 2026",
   "title": "Near Mint - SE Racing Micro Ripper 12” Kid Balance Bike w/ Pro-Mag Wheel",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 140,
   "shipping": 30,
   "priceUnknown": "best offer accepted"
  },
  {
   "id": 48,
   "url": "https://www.ebay.com/itm/700000048?nordt=true",
   "date": "May 31, 2026",
   "title": "Strider 12 Sport balance bike for kids. toddlers aged 18 months to 5 years.",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 40,
   "shipping": 48.18
  },
  {
   "id": 55,
   "url": "https://www.ebay.com/itm/700000055?nordt=true",
   "date": "May 23, 2026",
   "title": "Strider 12 Sport Balance Bike - Pink",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 49.99,
   "shipping": 14.99
  }
 ]
}
EOF
sed -i.bak "s/CAPTURED/$(date -u +%Y-%m-%dT%H:%M:%SZ)/" comps/strider-12-sport.json && rm comps/*.bak
mkdir -p finds/facebook-123
cat > finds/facebook-123/listing.json <<EOF
{
 "site": "facebook", "id": "123", "url": "https://www.facebook.com/marketplace/item/123/",
 "title": "Strider 12 Sport balance bike", "price": 60, "condition": "New", "status": "available",
 "pickup": true, "place": "Phoenix, AZ", "listedAt": "2026-07-01T00:00:00.000Z",
 "description": "Strider 12 Sport, blue. Brand new, never opened, still in the box. A gift we do not need.",
 "photos": [], "photosInListing": 0, "seller": { "joined": "2015" },
 "capturedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)", "source": "CompSniper"
}
EOF

# The search for new items keeps its sales in its own file.
awk '/"comps": \[/ { exit } { print }' comps/strider-12-sport.json > comps/strider-12-sport.new.json
cat >> comps/strider-12-sport.new.json <<'EOF'
 "comps": [
 {
  "id": 3,
  "url": "https://www.ebay.com/itm/700000003?nordt=true",
  "date": "Jul 20, 2026",
  "title": "Strider Bikes 12\" Classic Bike - Classic Design, Lightweight Construction, Id...",
  "condition": "Brand New",
  "group": "new",
  "price": 109.99,
  "shipping": 0
 },
 {
  "id": 17,
  "url": "https://www.ebay.com/itm/700000017?nordt=true",
  "date": "Jul 7, 2026",
  "title": "Strider 12 Sport Balance Bike for Kids 1-4 Years, Red",
  "condition": "Brand New",
  "group": "new",
  "price": 149.99,
  "shipping": 0
 }
]
}
EOF
