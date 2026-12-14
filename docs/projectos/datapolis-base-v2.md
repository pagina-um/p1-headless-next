# Portal BASE — migration to APIBase2V2

The IMPIC notice sent to PÁGINA UM in November 2026 states that the previous API version was scheduled for discontinuation on 4 December 2026. This is a plausible cause of failed legacy BASE integrations, not proof of the cause of every failed BASE request.

## Official references

- REST documentation: https://www.base.gov.pt/APIBase2V2
- Technical manual: https://www.base.gov.pt/Base4/media/0a07pkdi/DocAPIBase2V2.pdf
- Simplified terms: https://www.base.gov.pt/Base4/media/0a07pkdi/TermosCondicoesAPI-VerSimplificada-PT.pdf
- Initial bulk data: https://dados.gov.pt/

The REST documentation specifies the `_AcessToken` header and the `GetInfoContrato` endpoint with `idContrato` or `numDias` (maximum 90), among other parameters. Adjudicating entities, suppliers and CPV entries now have nested fields. The manual and terms PDFs could not be retrieved during implementation; the operator must review the applicable documentation and terms before activating any live access.

## Status and scope

`scripts/datapolis/base-v2.mjs` is a read-only candidate collector. It does not update the editorial archive, publish a contract, claim exhaustive coverage, retrieve the complete historical dataset or schedule authenticated calls. The existing public Natal em Contas data remain unchanged.

Run the fixture tests with no credentials:

```sh
node --check scripts/datapolis/base-v2.mjs
node scripts/datapolis/base-v2.mjs --self-test
```

These tests verify only documented example structures and synthetic inputs, not the live response schema. The collector deliberately stops on unexpected envelopes, invalid fields or duplicate contract IDs. It does not silently omit malformed records. It recognises explicit Christmas-related wording, but this is not the final editorial classification or proof of coverage.

## Activation checklist

1. Confirm with IMPIC whether the existing service token is valid for V2 and whether renewed acceptance or registration is required. Review the current terms, including any rate limits and data-use restrictions. No acceptance or token validity has been assumed.
2. In an authorised, private execution environment, configure the existing approved token as the secret environment variable `BASE_API_TOKEN`. Do not send it through chat, put it in a URL or commit it to GitHub. Set `BASE_V2_TERMS_ACCEPTED=1` only once the authorised operator has reviewed and accepted the terms. No new paid service is required by this code.
3. Validate a known public contract against the live response, e.g.:

```sh
node scripts/datapolis/base-v2.mjs --id 16082648
```

4. After confirming the structure and permitted limits, retrieve a bounded overlapping window to recover missed publication/revision dates:

```sh
node scripts/datapolis/base-v2.mjs --days 14
```

The exact window must be reconciled with the last successful source checkpoint. Validate what the API date parameter means, completeness/pagination and response limits against live documentation. Use the official Dados.gov files for initial bulk collection, as recommended by IMPIC. Retain the output only in the authorised private environment; it may contain identifying data and unreviewed candidates.
5. Reconcile each official contract ID with the canonical Natal em Contas dataset, including existing revisions, replacements, multiple parties, currency in cents, source links, dates, execution locations and documented versus estimated allocations. Never overwrite the editorial classification with the keyword filter. Review amendments separately. Preserve prior versions and reconcile omissions; zero candidates is not proof of no new data.
6. Only after the project-specific importer and independent live tests pass, configure its daily authenticated schedule, verify the canonical public edition and record the actual cutoff/version in the DATAPOLIS manifest. Keep the existing Central until autonomous publication is proven.

No credentials, raw responses or review artifacts may be uploaded to the public repository. All live access remains disabled until the authorisation and configuration steps are completed.
