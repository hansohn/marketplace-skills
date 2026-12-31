# Examples

Sample input and output for buying and selling. The older evals of `create-listing` also use
the selling sample (see `skills/create-listing/evals/evals.json`).

```
examples/
├── selling/
│   ├── inventory.csv                    # 2 items to sell, with every column
│   ├── Strider-12-Sport-generated.md    # create-listing output for row 1
│   └── Photos/                          # put your own photos here
└── buying/
    ├── Strider-12-Sport-shortlist.md    # find-listings output
    ├── listing.txt                      # text copied from a listing
    └── Strider-12-Sport-evaluation.md   # evaluate-listing output for listing.txt
```

The output files are real runs from December 29 (shortlist) and 30, 2026, with a comment added at the top
and progress messages left out. Two mistakes were corrected by hand: a sale date in the listing, and a
sentence about shipping in the evaluation. The sold prices are real. The items for sale in `buying/` are made up, so that no seller's post is in this
repo. Your results differ, because prices change and a model writes the text.

- **`inventory.csv`** has a **known issue** (the seat puncture on the Strider) and
  **extras in the notes** (the UPPAbaby keeps *bassinet, rain shield, original box*, but leaves
  out standard parts such as *canopy, basket*).
- **Fair value** is $70 in the shortlist and $69 in the evaluation. The sales were saved on different days,
  with a different typical shipping charge, and the evaluation left out a $15 sale by choice. That also changes the confidence.
- **Shipping:** the tables show what each buyer paid. To compare prices without shipping, the script lowers each
  free-shipping price by the typical charge: $31 in the listing and the evaluation, $24.48 in the shortlist. That is why the
  listing shows a $116.99 sale but a range that ends at $99.99.
- **File names:** a real run writes `{ItemPrefix}-Listing.md`. `.gitignore` blocks that name, so that
  a personal listing is not committed by accident. The sample has another name for that reason.

## CSV columns

| Column | Notes |
|---|---|
| `Make`, `Model` | Required for sold prices |
| `Model Number`, `Color`, `Year`, `Notes` | Normally filled |
| `Condition` | `New`, `Open Box`, `Used (Like New)`, `Used (Good)`, `Used (Fair)` or `For parts`. `New` means unopened, and is priced only from sales of new ones |
| `Specifics` | eBay item specifics, as `key: value; key: value` |
| `Photos` | Photo folder, relative to the CSV. `./Photos/` when empty |
| `Quantity` | 1 when empty |
| `MSRP`, `Asking`, `Platforms` | Optional. They replace the calculated or default value for the row |
| `Expiration` | Optional. The expiration date of the product, shown in the listing |

## Your own files

Under `examples/`, Git ignores saved prices (`comps/`), saved searches (`finds/`) and files in
`Photos/`. It does not ignore a photo or screenshot in another folder. Put photos in
`examples/selling/Photos/<item>/`. Any file name works. Without photos,
`create-listing` writes a list of photos to take.

## Try it

```
/marketplace:create-listing examples/selling/inventory.csv --platforms=fb --location="Phoenix, AZ 85016"
/marketplace:find-listings Strider 12 Sport --near="Phoenix, AZ" --max-price=80
/marketplace:evaluate-listing examples/buying/listing.txt
```

Each command can use CompSniper requests.
