# Edition storage and recovery

Server-side readers and writers use the Turso bindings documented in the README.
Production writes require the existing application permissions. Use an isolated
database for development and tests. Never export private rows, connection details
or tokens into a repository, build log or browser bundle.

## Data ownership

* p1_front_page_v1 holds the active grid, revision and previous and original layouts.
* p1_store_v1 holds Cultura, Memória, video, the magazine catalogue, DATAPOLIS
  jobs and radar, historical banner fields, audio metadata and temporary state.
  A field is addressed by the pair (k,f). Preserve empty fields. The baseline
  records the imported value. Live values can change independently.
* p1_magazine_counts_v1 keeps the original copy, reconciled archive and new
  readings separately for each series and issue. Historical fields also present
  in the import table are copies of that same history. Count the archive once.
* p1_banner_clicks_v1 contains daily accepted clicks since the switch. Earlier
  totals and daily figures are alternative views of the same historical events.
  Old view fields remain archival. New impressions are ignored.
* WordPress, PDF files, video and audio files are outside this migration.
  Audience data still comes from Vercel. Cached reports keep their deadlines.

## Copies at cutover

The original service was read only during transfer. p1_import_v1 stores verified
batches, with the original field value and its expiration. The imported old
front page predates the SQL edition. Use the current front page table instead.
Expired temporary rows can be removed by the normal cleanup.

The final production check in scripts/edition-transfer.mjs runs only on the
explicitly tagged verification release on main. It needs only Turso. It checks
durable coverage and compares each original magazine field in both directions.
It saves the current durable rows and revisions in p1_recovery_v1 in a single
transaction. It checks both directions against live rows within the transaction
and reads the committed row count again. No scheduled backups are created by this
job. Future builds skip it. The copies in these tables share the database's
failure domain. Keep the independent original service available.

## Recovery procedure

1. Preserve the affected edition and all subsequent writes first. Coordinate
   with the editor and stop competing writers before restoring any data.
2. Select a verified batch by creation time and batch identifier. Review the
   corresponding successful deployment and check the recorded row counts.
   Never combine incomplete batches. Reconstruct in an isolated database first.
3. For p1_recovery_v1 read body as JSON. For section store retain the exact k
   and f pair and the original string fields. For front the key is the row id.
   For magazine it is the series and issue. For click it is day and slug.
   Preserve stored JSON strings, timestamps, archives and live counts.
4. Compare the candidate and the current edition. Resolve any intervening edits
   with the editor. Apply only confirmed differences with revision checks.
   Reconcile aggregates by field and interval. Never add cumulative copies
   together. Keep expired sessions, error flags and job locks expired.
5. Read the result back, verify the newsroom, public pages and aggregate statistics
   and refresh the relevant page caches. Record the outcome without private data.
   A code rollback alone does not move new rows back to the former service.
   Use a compatible release or a reviewed forward fix for the current database.

All DATAPOLIS operators must use the reviewed SQL runner and its matching
driver. See [the runner contract](projectos/datapolis-admin.md). Keep older
scheduled jobs on hold until the operator bindings and versions have been checked.
