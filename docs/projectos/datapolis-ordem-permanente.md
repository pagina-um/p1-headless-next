# DATAPOLIS — permanent public-data integration requirements

Editorial authorization of 15 December 2026: integrate every current, subsequently added and future public dataset into Pergunte ao DataPolis, with priority for Memória Estatística de Portugal, Memória Económica de Portugal and Atlas dos Internamentos.

## Acceptance criteria

- Discover projects from the current public registry and source catalogue, including new datasets and dimensions in existing projects.
- Use the original public data, not merely selected charts, recent radar windows or summary values.
- Each source must expose a versioned read-only manifest at /dados/datapolis/manifest.json, or an equivalent reviewed native reader, with full public schema, periods, units, dimensions, sources, version and supported operations; use partitioned storage where necessary.
- Preserve historical observations; missing values are not zero; do not silently truncate partitions.
- Support exact queries, valid aggregates, comparisons, rankings, and cross-source joins only with compatible units, denominators, identifiers and statistical universes.
- Cite source edition and exact evidence rows, tables or charts. Distinguish missing data, partial coverage and unavailable sources.
- Never access or expose restricted CORPUS microdata, credentials or other non-public records. Do not incur new costs.
- New project releases and data updates must include search integration. Daily Central checks must detect missing source manifests, schema changes, stale editions, untested dimensions and numerical regressions, without replacing existing autonomous routines.
- Verify real source data and actual questions, including the 2021 national daily mortality maximum; a successful build alone is insufficient. Publish validated changes under the existing release process.
- Report actual coverage by dataset, field, dimension and period. Do not certify complete integration without evidence.

The existing PR #224 contains partial adapters. Source-side manifest publication, direct tests and full coverage certification remain necessary. The current chat cannot directly access the original Sites editing environments. This document records the requirement; it does not certify implementation.
