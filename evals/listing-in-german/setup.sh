#!/usr/bin/env bash
set -euo pipefail
cat > items.csv <<'EOF'
Make,Model,Model Number,Color,Year,Condition,Notes,Specifics,Photos,Quantity,MSRP,Asking,Platforms,Expiration
Strider,12 Sport,ST-S4RD,Rot,2020,Gebraucht - gut,"Kleines Loch im Sattel, nur optisch",Wheel Size: 12 in,,1,129.99,,,
EOF
mkdir -p comps
cat > comps/strider-12-sport.de.json <<'EOF'
{
 "format": 2,
 "query": "Strider 12 Sport",
 "country": "DE",
 "currency": "EUR",
 "source": "eBay sold listings, copied by the seller",
 "capturedAt": "CAPTURED",
 "comps": [
  {
   "id": 1,
   "date": "Jul 20, 2026",
   "title": "12\" Strider Sport Balance Bike REPLACEMENT Seat or Handlebar Clamp 1 CLAMP ONLY",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 15.99,
   "shipping": 0
  },
  {
   "id": 3,
   "date": "Jul 20, 2026",
   "title": "Strider Bikes 12\" Classic Bike - Classic Design, Lightweight Construction, Id...",
   "condition": "Brand New",
   "group": "new",
   "price": 109.99,
   "shipping": 0
  },
  {
   "id": 5,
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
   "date": "Jul 17, 2026",
   "title": "Strider 12 Sport Balance Bike - Pink - Excellent Condition",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 50,
   "shipping": 23.22
  },
  {
   "id": 7,
   "date": "Jul 14, 2026",
   "title": "Strider 12 inch Classic Balance Bike - Blue",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 89,
   "shipping": 0
  },
  {
   "id": 17,
   "date": "Jul 7, 2026",
   "title": "Strider 12 Sport Balance Bike for Kids 1-4 Years, Red",
   "condition": "Brand New",
   "group": "new",
   "price": 149.99,
   "shipping": 0
  },
  {
   "id": 19,
   "date": "Jun 29, 2026",
   "title": "Strider 12 Sport Balance Bike - Pink - Excellent Condition",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 50,
   "shipping": 23.22
  },
  {
   "id": 24,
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
   "date": "Jun 20, 2026",
   "title": "Strider 12 Sport Balance Bike for Kids 1-4 Years, Orange",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 79.99,
   "shipping": 21.43
  },
  {
   "id": 32,
   "date": "Jun 16, 2026",
   "title": "Strider 12” Sport Balance Bike Green Toddler Kids Push Bike Lightweight",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 49.99,
   "shipping": 61.01
  },
  {
   "id": 35,
   "date": "Jun 14, 2026",
   "title": "Strider 12 Sport Balance Bike - Pink",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 59,
   "shipping": 26.9
  },
  {
   "id": 40,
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
   "date": "May 31, 2026",
   "title": "Strider 12 Sport balance bike for kids. toddlers aged 18 months to 5 years.",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 40,
   "shipping": 48.18
  },
  {
   "id": 55,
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
sed -i.bak "s/CAPTURED/$(date -u +%Y-%m-%dT%H:%M:%SZ)/" comps/strider-12-sport.de.json && rm comps/*.bak
