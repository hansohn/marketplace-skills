#!/usr/bin/env bash
set -euo pipefail
mkdir -p comps finds/facebook-456
cat > comps/lego-10220-volkswagen-t1-camper-van.json <<EOF
{
 "format": 2,
 "query": "LEGO 10220 Volkswagen T1 Camper Van",
 "source": "eBay sold listings, copied by the seller",
 "capturedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
 "comps": [
  {
   "id": 1,
   "url": "https://www.ebay.com/itm/710000001",
   "date": "Dec 12, 2026",
   "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van NEW SEALED Retired",
   "condition": "Brand New",
   "group": "new",
   "price": 310,
   "shipping": 18
  },
  {
   "id": 2,
   "url": "https://www.ebay.com/itm/710000002",
   "date": "Nov 30, 2026",
   "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van NEW SEALED Retired",
   "condition": "Brand New",
   "group": "new",
   "price": 329,
   "shipping": 0
  },
  {
   "id": 3,
   "url": "https://www.ebay.com/itm/710000003",
   "date": "Dec 10, 2026",
   "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van complete with manual",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 110,
   "shipping": 15
  },
  {
   "id": 4,
   "url": "https://www.ebay.com/itm/710000004",
   "date": "Dec 2, 2026",
   "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van complete with manual",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 118,
   "shipping": 14
  },
  {
   "id": 5,
   "url": "https://www.ebay.com/itm/710000005",
   "date": "Nov 21, 2026",
   "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van complete with manual",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 105,
   "shipping": 16
  },
  {
   "id": 6,
   "url": "https://www.ebay.com/itm/710000006",
   "date": "Nov 15, 2026",
   "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van complete with manual",
   "condition": "Pre-Owned",
   "group": "used",
   "price": 125,
   "shipping": 15
  }
 ]
}
EOF
cat > finds/facebook-456/listing.json <<EOF
{
 "site": "facebook", "id": "456", "url": "https://www.facebook.com/marketplace/item/456/",
 "title": "LEGO 10220 Volkswagen T1 Camper Van, sealed", "price": 280, "condition": "New", "status": "available",
 "pickup": true, "place": "Phoenix, AZ", "listedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
 "description": "LEGO 10220 VW Camper Van. Retired set, new in the sealed box. Kept in a closet.",
 "photos": [], "photosInListing": 0, "seller": { "joined": "2017" },
 "capturedAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)", "source": "CompSniper"
}
EOF

# The search for new items keeps its sales in its own file.
awk '/"comps": \[/ { exit } { print }' comps/lego-10220-volkswagen-t1-camper-van.json > comps/lego-10220-volkswagen-t1-camper-van.new.json
cat >> comps/lego-10220-volkswagen-t1-camper-van.new.json <<'EOF'
 "comps": [
 {
  "id": 1,
  "url": "https://www.ebay.com/itm/710000001",
  "date": "Dec 12, 2026",
  "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van NEW SEALED Retired",
  "condition": "Brand New",
  "group": "new",
  "price": 310,
  "shipping": 18
 },
 {
  "id": 2,
  "url": "https://www.ebay.com/itm/710000002",
  "date": "Nov 30, 2026",
  "title": "LEGO Creator Expert 10220 Volkswagen T1 Camper Van NEW SEALED Retired",
  "condition": "Brand New",
  "group": "new",
  "price": 329,
  "shipping": 0
 }
]
}
EOF
