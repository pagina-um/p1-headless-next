# Pergunte ao DataPolis: record-level access

The question catalogue is a discovery index, not the full universe of published records. The private radar's recent windows must not be used to establish historical coverage. New public projects need documented read-only adapters with explicit schema, time coverage, units, dimension semantics, and links to evidence.

This change connects the national daily mortality series to the full public edition, and reads current source records for Natal em Contas, Casos de Política, CADA, ERC, Património Público Doado and the published financial indicators of environmental associations. The remaining projects retain existing coverage; notably football, tax benefits, hospital emergency and the age/geography dimensions of mortality still need further record-level adapters. No private Corpus data are accessed.

The two reported 2021 mortality questions should route directly to the national daily series. Every day of the requested year must have a valid count before reporting its minimum, maximum or sum. No missing value is zero. Live source errors are distinct from an absent indicator. The source is re-read when evidence is opened; a later source revision may change the result. Add stable source edition identifiers before guaranteeing historical reproducibility across source revisions.

Verification: `npm run test:datapolis` (synthetic historical test records, not real counts), `npx tsc --noEmit`, `npm run lint`, `npm run build`. Test the two exact questions in the Vercel preview against the live source before release. Check both the answer and evidence table, the number of days in 2021, and manually compare against the original Atlas. External source access was not available in the contributing chat runtime.
