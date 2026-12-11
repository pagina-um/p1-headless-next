# Editorial export / Exportação editorial

## Use

The main administration links to **Exportação editorial · Revistas** at
`/admin/exportacao-editorial`. Authenticate with the existing main admin
credentials. Select the inclusive original publication dates (up to 31
calendar days) and download the ZIP. Keep the tab open. The browser builds
the archive, avoiding a single oversized serverless ZIP response.

For weekly issue 001 use **2026-12-05 — 2026-12-11**. All public categories
are exported intentionally: editorial selection (including exclusions for
Cultura, with music and theatre exceptions) takes place from the inventory
and exact source metadata, not an unreliable automatic title classifier.

## Files

- `inventario.csv` / `inventario.json`: IDs, titles, authors, original
  publication dates, modification dates, taxonomies, canonical URLs,
  file paths and retrieval status.
- `originais/*.json`: source WordPress HTML, lead/headline fields, source
  media metadata including captions and descriptions, and image references.
- `artigos/*.html`: portable reading copies with local images, source
  links and passive HTML. JSON preserves the untouched source HTML.
- `imagens/`: original media files when available, keyed by SHA-256,
  with fallback responsive variants recorded in the report. Identical
  binary images are stored once; visual duplicates of different crops
  or encodings still require layout review.
- `publicidade/`: official vector masthead and book metadata/cover references.
- `relatorio.json` / `LEIA-ME.txt`: fixed closing time (UTC and Lisbon),
  counts and warnings. Any missing article, image, non-static infographic
  or repository-native body must be resolved before claiming a complete
  publication. Prices, availability, and sales terms must be rechecked.

## Access and source integrity

Every endpoint is protected in development, preview and production by
the existing main-admin Basic credentials. Missing credentials fail closed.
Responses are private, no-store and noindex. No WordPress authentication
secrets, draft posts, password-protected articles, private content or
revisions are exposed. The GraphQL requests use the current WordPress
service URL, read only and reject partial errors. The media proxy limits
hosts, paths, MIME types, byte size and redirect destinations. No database
changes or new credentials are required.

The inventory is re-read at the original cutoff before archiving; changes
in membership abort the export. WordPress is not a historical version
store: article text is the latest published version at retrieval, not
a reconstruction of a past revision. Interactive charts and
repository-native article bodies are listed for manual retrieval when they
cannot be represented as static source HTML. Large intervals or archives
over 450 MiB require smaller date ranges.

## Verification

Run the targeted Jest tests:

    npm test -- --runInBand editorial-export-core.test.ts exportacao-editorial/dados/route.test.ts

Then run the normal typecheck and Vercel preview. On an authenticated
preview, export a week and inspect inventory reconciliation, at least
one full article, its local figures, and the ZIP using an unzip utility.
Confirm that an unauthenticated request to the page and API returns 401
(or 503 when credentials are not configured). Never include admin
credentials in URLs, logs or test fixtures.
