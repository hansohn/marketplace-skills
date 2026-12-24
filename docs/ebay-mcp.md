# eBay MCP server (optional)

`/marketplace:ebay-draft` works without this server. It writes `ebay-drafts.csv`, which you
upload in Seller Hub under Reports > Uploads. You then finish each draft and publish it.

The community [eBay MCP server](https://github.com/YosefHayim/ebay-mcp) adds category lookup,
required item specifics and photo upload. It needs Node.js 24 and free
[eBay developer keys](https://developer.ebay.com/my/keys):

```bash
npx -y ebay-mcp login
claude mcp add ebay \
  --env EBAY_ENVIRONMENT=production \
  --env EBAY_MCP_TOOLS=commerce-taxonomy,commerce-media \
  --env EBAY_MCP_MEDIA_DIRS=/absolute/path/to/your/photos \
  -- npx -y ebay-mcp
```

Keep `EBAY_MCP_TOOLS` set. The server loads about 390 tools without it, and the two families
above hold every tool this plugin uses.
