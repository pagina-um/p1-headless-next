# Digital magazines

The PDF remains in the WordPress media library / existing PÁGINA UM S3 bucket. It is never proxied through Vercel or committed to Git. The first approved issue is seeded in src/revistas/seed.ts and its cover is extracted from the approved PDF.

Public archive: /revistas; permanent issue page: /revistas/001.
Editor: /admin/revistas (main admin credentials; validate the PDF, then publish). The archive uses an independent Redis hash, one entry per issue. Corrections retain the number and dates. The homepage grid is not changed automatically: add the static block "Revista Semanal" in /admin, position it, set mobile priority, and save the layout. After that it automatically presents the latest published issue.

For subsequent issues: upload the final PDF to WordPress, copy its public URL, enter the issue details and publish. The administrator looks for the WordPress preview and offers an optional cover upload. Only the small cover thumbnail and catalogue metadata are stored in Redis if no remote thumbnail is used. PDF traffic is served directly from the existing storage. No new storage service or package dependency.

## Private readership statistics

All website PDF links now use /revistas/NNN/ler (optional internal source tag), an uncached 302 redirect to the original validated S3 URL. The PDF bytes never traverse the app. A qualifying browser navigation on paginaum.pt in the production environment increments the aggregate counters for that series and issue in Turso in one atomic SQL update. HEAD, speculative prefetch and recognisable automated traffic are excluded. The filter is heuristic, not bot-proof. The redirect remains usable if counter writes fail. No IP, cookie, fingerprint or raw user agent/referrer is stored by this counter. The counters represent requests to open the PDF, not unique people, completed transfers or offline PDF reads. A reader returning to the site link can be counted again. Direct S3 access bypasses the counters; no historical accesses are inferred. Statistics begin with the first recorded event, and 24h/48h/7d/30d windows use that event rather than the publication date. Days are Europe/Lisbon calendar days. Sources are a bounded category based on the referrer, or the tagged internal link if no referrer is available; mobile/tablet/computer/unknown classification is heuristic. The private dashboard and CSV endpoints live below /admin/revistas/estatisticas, require main admin Basic auth in every environment, and return no-store responses. Preview builds and tests never write to production counters.

The private readership dashboard refreshes its server-rendered data every 30 seconds while the tab is visible, and refreshes on return to a stale tab. The last successful consultation displays seconds. Messaging-app browser user agents are eligible, but known bare preview agents remain excluded. No changes are made to previously recorded totals.

## Moving the counters to the edition database

The production counter table is p1_magazine_counts_v1. Each series and issue has its own row. The first production dashboard read or opening imports weekly issues 1–3 and Cultura 1 from their existing Redis hashes. Missing or inconsistent historical counts abort the import and must be investigated. No Redis key is written or removed. New editions start directly in Turso. PDF storage, the catalogue, and the admin permissions stay unchanged.

The original snapshot remains separate from the current archive and from new openings. After at least 60 seconds, the next statistics consultation reads the old hashes once more to include any writes in flight. It replaces only the archive after verifying the first timestamp and non-decreasing counts. A failed verification leaves the previous copy in service and retries on a later consultation. Check the production logs for "Magazine archive reconciled" for each issue and compare the two private dashboards with the pre-release figures. Keep the two portions separate during recovery. Never add a complete legacy hash to an already imported total. If rolling back, keep this counter module in place so writers do not split across databases.

Run npm run test:revistas for isolated in-memory SQLite tests, including competing openings, imports, late legacy writes and time windows. No test opens an actual PDF.
