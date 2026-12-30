# What is new since an earlier search

Used by `find-listings`, step 1, when the user asks what changed.

1. Read the point, place, radius, budget and wordings of the earlier search: run `find-listings.js --show` on its saved
   file in `finds/`.
2. Run the search again with those and `--refresh`. This uses a request for each site and each `--also`.
3. The script marks listings "not seen before" or "down from $X", shipping included. "Not seen before" can be an old
   listing, so give its date.
4. Without a "Compared with" line, there was no earlier search: say so.
