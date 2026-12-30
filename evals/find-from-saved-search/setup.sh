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
mkdir -p finds
cat > finds/search-strider-12-sport-facebook.json <<EOF
{
 "search": {
  "site": "facebook",
  "query": "Strider 12 Sport",
  "maxPrice": 60,
  "near": "33.45,-112.07",
  "place": "Phoenix, AZ",
  "radiusMiles": 25
 },
 "listings": [
  {
   "site": "facebook",
   "id": "901",
   "url": "https://www.facebook.com/marketplace/item/901/",
   "title": "Strider 12 Sport balance bike blue",
   "change": "down from \$45",
   "price": 35,
   "condition": "Used - Good",
   "status": "available",
   "listedAt": "2026-12-20T00:00:00.000Z",
   "place": "Tempe",
   "pickup": true,
   "photos": []
  },
  {
   "site": "facebook",
   "id": "902",
   "url": "https://www.facebook.com/marketplace/item/902/",
   "title": "Strider 12 Sport - like new",
   "price": 50,
   "condition": "Used - Like New",
   "status": "available",
   "listedAt": "2026-12-20T00:00:00.000Z",
   "place": "Mesa",
   "pickup": true,
   "photos": []
  },
  {
   "site": "facebook",
   "id": "903",
   "url": "https://www.facebook.com/marketplace/item/903/",
   "title": "Strider seat and seat post only",
   "price": 10,
   "condition": "Used - Good",
   "status": "available",
   "listedAt": "2026-12-20T00:00:00.000Z",
   "place": "Phoenix",
   "pickup": true,
   "photos": []
  },
  {
   "site": "facebook",
   "id": "904",
   "url": "https://www.facebook.com/marketplace/item/904/",
   "title": "Strider 12 Sport",
   "price": 20,
   "condition": "Used - Good",
   "status": "sold",
   "listedAt": "2026-12-20T00:00:00.000Z",
   "place": "Phoenix",
   "pickup": true,
   "photos": []
  },
  {
   "site": "facebook",
   "id": "905",
   "url": "https://www.facebook.com/marketplace/item/905/",
   "title": "WANTED: Strider bike",
   "price": 30,
   "condition": "Used - Good",
   "status": "available",
   "listedAt": "2026-12-20T00:00:00.000Z",
   "place": "Phoenix",
   "pickup": true,
   "photos": []
  },
  {
   "site": "facebook",
   "id": "906",
   "url": "https://www.facebook.com/marketplace/item/906/",
   "title": "Strider 14x balance bike",
   "price": 55,
   "condition": "Used - Good",
   "status": "available",
   "listedAt": "2026-12-20T00:00:00.000Z",
   "place": "Glendale",
   "pickup": true,
   "photos": []
  },
  {
   "site": "facebook",
   "id": "907",
   "url": "https://www.facebook.com/marketplace/item/907/",
   "title": "Kids balance bike 12 inch black",
   "price": 15,
   "condition": "Used - Good",
   "status": "available",
   "listedAt": "2026-12-20T00:00:00.000Z",
   "place": "Phoenix",
   "pickup": true,
   "photos": []
  }
 ],
 "comparedWith": { "date": "2026-12-20", "sameOptions": true },
 "capturedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
 "source": "CompSniper"
}
EOF
mkdir -p finds
cat > finds/search-strider-12-sport-ebay.json <<EOF
{
 "search": {
  "site": "ebay",
  "query": "Strider 12 Sport",
  "maxPrice": 60
 },
 "listings": [
  {
   "site": "ebay",
   "id": "801",
   "url": "https://www.ebay.com/itm/801",
   "title": "Strider 12 Sport Balance Bike Green",
   "price": 28,
   "shipping": 45.5,
   "condition": "Pre-Owned",
   "status": "available",
   "photos": []
  },
  {
   "site": "ebay",
   "id": "802",
   "url": "https://www.ebay.com/itm/802",
   "title": "Strider 12 Sport Balance Bike Pink",
   "price": 30,
   "shipping": 12,
   "condition": "Pre-Owned",
   "status": "available",
   "photos": []
  }
 ],
 "capturedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
 "source": "CompSniper"
}
EOF
