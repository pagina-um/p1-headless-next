# Pergunte ao DataPolis: record-level access

The question catalogue is a discovery index, not the full universe of published records. The private radar's recent windows must not be used to establish historical coverage. New public projects need documented read-only adapters with explicit schema, time coverage, units, dimension semantics, and links to evidence.

This change connects the national daily mortality series to the full public edition, and reads current source records for Natal em Contas, Casos de Política, CADA, ERC, Património Público Doado and the published financial indicators of environmental associations. The remaining projects retain existing coverage; notably football, tax benefits, hospital emergency and the age/geography dimensions of mortality still need further record-level adapters. No private Corpus data are accessed.

The two reported 2021 mortality questions should route directly to the national daily series. Every day of the requested year must have a valid count before reporting its minimum, maximum or sum. No missing value is zero. Live source errors are distinct from an absent indicator. The source is re-read when evidence is opened; a later source revision may change the result. Add stable source edition identifiers before guaranteeing historical reproducibility across source revisions.

Verification: `npm run test:datapolis` (synthetic historical test records, not real counts), `npx tsc --noEmit`, `npm run lint`, `npm run build`. Test the two exact questions in the Vercel preview against the live source before release. Check both the answer and evidence table, the number of days in 2021, and manually compare against the original Atlas. External source access was not available in the contributing chat runtime.


## Federated public data access

The public registry supplies the project list. The question engine now includes 15 additional source adapters on top of the original seven, with the existing demographic reader retained. This is coverage of at least one directly readable dataset per adapted project, **not** certification of complete dataset coverage.

| Scope | Projects |
| --- | --- |
| Direct records or selected historical tables | Atlas da Mortalidade (national daily series), Natal em Contas, Casos de Política, CADA, ERC, Património Público Doado, Forum Ambiente (financial indicators), Atlas do Futebol (selected seasons and competitions), Observatório das Urgências (service-day records), Escolas em Contexto (observed results, at least 30 students), Atlas dos Cursos Superiores (annual offers), Caderno Parlamentar (activity and questions), Atlas da Segurança (national crime types), Atlas da Imigração (Q1 social security series), Mapa das Emissões Industriais, Transparência dos Media (directory), SAD em Contas (events), Cinema Português em Contas (release dates), Portugal Mineiro (layer identifiers). |
| Direct but summary-level only | Benefícios Fiscais em Portugal, Atlas dos Apoios Públicos, Estado em Contas (six documented indicators). |
| Existing demographic reader | Atlas Demográfico (published edition; existing territorial catalogue). |
| Existing indexed tables; deeper adapters pending | Memória Estatística de Portugal, Memória Económica de Portugal, Atlas dos Internamentos. |
| Separate public reports only | CORPUS; no restricted microdata. |

The full project coverage audit must verify every dimension, metric, history and partition against the actual public edition. The present adapters have not been verified against live upstream sources in the contributing environment. Do not claim that all raw records are searchable on this basis.

## Contract for future integration

A registered source can expose a version 1 JSON manifest at /dados/datapolis/manifest.json. Each dataset has a stable id, title, note, typed columns (text, date, number, link; unit in the third field), supported operations and a list of same-origin public partitions with optional from/to date bounds. Additive numerical columns and mandatory dimension filters must be declared explicitly. Partitions are JSON arrays of rows with the same column order; missing values are null. The public question engine validates the paths, types, operations and size limits. It never follows an arbitrary reader-supplied URL.

Add the project to the public registry and the approved source catalogue before exposing the manifest. No source project has been modified to publish a manifest by this change; native publishing must be implemented and validated in each project's environment. Test the actual source and completeness before exposing it as full coverage.

Broad queries that exceed the partition budget must return a scope request rather than a result computed on a truncated subset. Results remain limited to the documented measure and statistical universe.
