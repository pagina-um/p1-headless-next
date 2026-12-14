# DATAPOLIS — portable edition receipts

## Scope

This module implements the common receipt validation layer, not a second data
writer. It runs in the original authorised collector's environment. It uses
Python 3.9+ with standard-library zoneinfo and no additional dependencies. The
CORPUS platform is excluded. Its public derived Atlas dos Internamentos may use
only authorised aggregate edition metadata.

## Integration

1. Keep the existing source collector, schema, project-specific validation,
   exclusive writer lock and publication mechanism. Do not copy restricted
   datasets to this repository. Do not introduce a new paid scheduler.
2. Run the existing collector and validate its exact edition bytes (or
   documented canonical hash-index bytes). Reconcile counts, source revisions,
   keys, units and period coverage. Never generate a new edition merely because
   an audit ran. Preserve the last valid edition.
3. Publish changed data through the existing authorised mechanism. A reader-facing
   JSON evidence endpoint must expose editionEvidenceVersion=1, slug, immutable
   version, sha256 of the same bytes, recordCount and editionDate (data cutoff).
   Confirm it serves the actual public edition rather than a candidate.
4. The original collector writes a private report containing slug, version,
   recordCount, dataCutoff, sourceCheckedAt, validatedAt, publishedAt,
   validationPassed, sourceResult and sources (id, checkedAt, status).
   All timestamps are real, timezone-qualified. Set
   metadataDisclosureAuthorized=true only for authorised public metadata.
5. Under the original collector's exclusive lock, stage a new receipt:

```sh
python3 scripts/datapolis/edition_receipt.py --self-test
python3 scripts/datapolis/edition_receipt.py \
  --report /private/review.json \
  --edition-file /private/validated-edition.json \
  --evidence-url https://paginaum.pt/projecto/exemplo/edicao-publica \
  --previous /private/previous-manifest.json \
  --output /private/new-manifest.json
```

Omit --previous for the first changed edition only. The example URL and paths are
placeholders, not deploy targets. The original collector must supply its real
paths and exact canonical endpoint. A first unchanged edition without a
previous verified receipt cannot be certified.

6. Publish the staged metadata using the original host's mechanism, not a new
   deployment service. Reread the actual public manifest and compare it with
   the staged bytes. Preserve the previous manifest for recovery. Only then
   configure its real URL in scripts/datapolis/inventory.json via reviewed PR.
   A failed receipt does not roll back an already published data edition;
   the original collector must record this partial state and recover safely.

The module rejects CORPUS, unauthorised metadata, missing source reviews, failed
validation, stale source timestamps, conflicting hashes/counts, date regression
and changed bytes falsely declared unchanged. Its output is a staged v1 receipt,
not proof that the receipt itself has been published.

The module does not have the credentials, data schemas, source-specific
collectors or publishing interfaces of the externally hosted Sites. It cannot
migrate or schedule those applications by itself. Each original updater needs
a real integration and independent end-to-end test before it can be marked
operational. Preserve the existing scheduled routines until that is proven.
No new services, licences, paid API calls or credentials are required by the
receipt module.
