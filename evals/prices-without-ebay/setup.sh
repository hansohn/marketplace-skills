#!/usr/bin/env bash
set -euo pipefail
mkdir -p comps
cat > comps/strider-12-sport.br.json <<'EOF'
{
 "format": 2,
 "query": "Strider 12 Sport",
 "source": "Facebook listings marked as sold, last asking price, by CompSniper",
 "country": "BR",
 "currency": "BRL",
 "asking": true,
 "capturedAt": "CAPTURED",
 "comps": [
  {
   "id": 1,
   "date": "Dec 3, 2026",
   "title": "Bicicleta de equilíbrio Strider 12 Sport vermelha",
   "condition": "Used",
   "price": 450,
   "url": "https://www.facebook.com/marketplace/item/700000001/",
   "group": "used"
  },
  {
   "id": 2,
   "date": "Dec 4, 2026",
   "title": "Strider 12 Sport azul",
   "condition": "Used",
   "price": 520,
   "url": "https://www.facebook.com/marketplace/item/700000002/",
   "group": "used"
  },
  {
   "id": 3,
   "date": "Dec 5, 2026",
   "title": "Selim para Strider 12 (só o selim)",
   "condition": "Used",
   "price": 80,
   "url": "https://www.facebook.com/marketplace/item/700000003/",
   "group": "used"
  },
  {
   "id": 4,
   "date": "Dec 6, 2026",
   "title": "Strider 12 Sport preta, pouco uso",
   "condition": "Used",
   "price": 560,
   "url": "https://www.facebook.com/marketplace/item/700000004/",
   "group": "used"
  },
  {
   "id": 5,
   "date": "Dec 7, 2026",
   "title": "Strider 12 Sport rosa",
   "condition": "Used",
   "price": 480,
   "url": "https://www.facebook.com/marketplace/item/700000005/",
   "group": "used"
  },
  {
   "id": 6,
   "date": "Dec 8, 2026",
   "title": "Strider 12 Sport amarela com buzina",
   "condition": "Used",
   "price": 500,
   "url": "https://www.facebook.com/marketplace/item/700000006/",
   "group": "used"
  }
 ]
}
EOF
sed -i.bak "s/CAPTURED/$(date -u +%Y-%m-%dT%H:%M:%SZ)/" comps/strider-12-sport.br.json && rm comps/*.bak
