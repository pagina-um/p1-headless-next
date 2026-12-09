# Audience live view: operations

This document describes the live audience implementation and its operating
limits. The reader-facing section is named **Em directo**. Production drain
activation and end-to-end verification are still pending; see the release
status below.

## Architecture and routes

Vercel Web Analytics Drains delivers page-view events to this application over
HTTPS. The receiver validates the delivery, stores a minimal event projection
in the existing Turso database, and maintains minute aggregates. The private
live view reads those records; it does not query the historical hourly
Analytics API for the current minute.

| Route | Purpose | Access |
| --- | --- | --- |
| `POST /api/audiencias/drain` | Receive signed Web Analytics batches. | Machine endpoint, authenticated with the drain signature. |
| `GET /audiencias/directo` | Render the **Em directo** page. | Existing individual audience authorization. |
| `GET /audiencias/directo/dados?minutes=5` | Return the selected rolling window and freshness information. | Existing individual audience authorization. |

The data endpoint accepts only `minutes=5`, `15`, `30`, or `60`, defaulting to
15. It returns counts for all four rolling windows, the incomplete current
minute, and a 60-minute series. The page ranking (up to 25 paths) and referrer
distribution (up to 20 hosts) use the selected window. Server timestamps
determine the window; display times use `Europe/Lisbon`.

Page titles are enriched with the existing editorial metadata service using
a **1,500 ms** budget for the live endpoint. A missing title falls back to the
path. Historical queries retain the metadata service's default **8,000 ms**
budget; a slow metadata lookup must not hold the live view for that long.

The private page and JSON endpoint must preserve the existing audience access
checks, immediate revocation, and private, non-cacheable responses. The
receiver authenticates each delivery independently; opening the live page does
not grant permission to submit events.

## Counting and freshness

The live view counts received **page views**, not people currently reading.
It does not infer presence, session duration, or simultaneous readers from a
page-view event. Unique visitor counts are not reconstructed from the stored
projection.

Use the event timestamp, in Unix milliseconds, to assign its minute. Record
receipt time separately so that transport delay and the latest receiver
activity can be shown. Late events update their original minute rather than
being counted as new activity in the minute of receipt.

The browser refreshes every **10 seconds** while the view is active. This is a
display refresh interval, not a delivery guarantee. The source sends batches
and can deliver them late. The report is `delayed` when the **age of the latest
accepted event exceeds 90 seconds**, or the **age of the latest receipt of a
new accepted event exceeds 180 seconds**, measured against report generation
time. This condition is based on freshness, not the difference between an
event's timestamp and its receipt timestamp. Low traffic can also produce a
gap; the notice does not establish a confirmed outage.

Keep the last event and receipt timestamps visible. A failed request must not
replace a previous result with a fabricated zero. Before the first real
delivery, present a waiting state. `collectionStartedAt` comes from
`started_at`, the **minimum timestamp of all accepted events**, not the first
receiver invocation. An initially delayed batch therefore establishes coverage
at its event time. The value indicates the earliest received event; it does
not prove that every earlier or intervening event was delivered. The live
record cannot recreate minute-level data from earlier hourly reports.

## Delivery authentication and validation

The receiver uses the Node.js runtime and validates
`x-vercel-signature` as **HMAC-SHA1 over the original request body bytes**,
with `AUDIENCIAS_DRAIN_SECRET` as the key. Compare the hexadecimal signatures
in constant time after checking their lengths and format. The header is a
signature, not the secret itself. Parse JSON only after authentication.

Configure uncompressed JSON delivery. Vercel documents JSON as an array of
events and batches up to 1 MB. The receiver limits the body to **2 MiB** and
allows **five seconds** to read it. It rejects non-JSON and compressed bodies.
Do not log request bodies, signature headers, secrets, or upstream credential
values.

Accept the documented `vercel.analytics.v1` and `vercel.analytics.v2` event
shapes. Both provide `eventType`, a millisecond `timestamp`, `projectId`,
`ownerId`, `origin`, and `path`; additional fields can include `referrer`,
`deviceId`, `vercelEnvironment`, and deployment or device metadata. The older
v1 shape can include `sessionId` and `dataSourceName`; v2 does not require
these fields. Only `eventType: "pageview"` contributes to the audience view.

Before persistence, enforce this scope:

| Check | Expected value |
| --- | --- |
| Project | `prj_nxjQquOhfbytIyNzasZ9Rvj373R6` (`p1-headless-next`) |
| Owner/team | `team_gH7qlXOtULvLjrvL0lcVFu4K` (`p1-23a0a1ca`) |
| Environment | `production` |
| Origin hostname | `paginaum.pt` or `www.paginaum.pt` |

The expected identifiers come from trusted server configuration, never query
parameters supplied by the browser. Reject malformed or unauthenticated
requests. Authenticated events outside the permitted scope are ignored and
must not enter production counts. Exclude internal audience, administration,
API, and asset paths according to the implementation's path filter.

Normal deliveries return HTTP 200 after accepted events have been durably
handled. A persistence failure returns HTTP 503. Retried requests do not
increment the same stored event twice. Empty or entirely filtered batches can
be acknowledged without writing records.

For an explicit delivery test, add **`x-p1-audiencias-test: 1`** to the test
request's custom headers. The receiver still verifies the raw-body HMAC and
parses the JSON batch, then returns HTTP 200 without persistence and logs only
`AUDIENCIAS_DRAIN_TEST_OK`. This custom test header is not a provider event
field, is not an authentication bypass, and must **not** be saved on the live
drain configuration.

## Deduplication and data minimization

The published Web Analytics schemas do not document a unique provider event
ID. Deduplication therefore uses a **SHA-256 fingerprint of a canonical event
representation**, including the event timestamp and stable event fields.
Canonicalization must be independent of JSON object key order. Identification
fields may participate transiently in the fingerprint so that different
devices viewing the same page in the same millisecond are not collapsed.

The fingerprint is an event identity for idempotent ingestion, not a stored
visitor identity. Do not store raw IP addresses, device IDs, session IDs, full
request bodies, custom event payloads, or query strings. Retain the normalized
page path without its query or fragment; reduce referrer URLs to their
hostname. Any retained display metadata must be explicitly selected rather
than copied wholesale from the delivery.

Without a provider event ID, byte-for-byte equivalent legitimate events can
be indistinguishable from redelivery. This is a documented limitation of the
fingerprint approach; do not describe the result as exact-once delivery.
Event insertion and aggregate updates must be coordinated so that a duplicate
or a transaction retry cannot inflate minute totals.

## Storage and retention

Reuse the project's existing Turso configuration:
`MYSQL_TURSO_DATABASE_URL` and `MYSQL_TURSO_AUTH_TOKEN`. Do not create another
database subscription or modify existing audience authorization, editorial,
or WordPress tables.

The live feature owns only these namespaced tables:

```text
p1_audience_live_v1_{prod|test}_{validated_namespace}_events
p1_audience_live_v1_{prod|test}_{validated_namespace}_minutes
p1_audience_live_v1_{prod|test}_{validated_namespace}_state
```

Validate the namespace before constructing SQL identifiers. Bind all event
values as SQL parameters. Production and test namespaces must remain separate;
integration-test cleanup may target only its own validated temporary tables.

| Record | Cleanup threshold |
| --- | --- |
| Minimal event projection and fingerprint | Seven days. |
| Minute aggregates | 90 days. |
| Receiver state | Bounded operational counters and freshness information. |

Cleanup is opportunistic during ingestion of a **non-empty accepted event
projection**. A persisted `cleanup_at` claim permits one cleanup attempt per
minute across function instances. Each claimed pass deletes at most **5,000
expired event rows** and **5,000 expired minute rows**. A backlog can require
several passes. With no accepted traffic, cleanup does not run; there is no
scheduled deletion job in this implementation.

Seven and 90 days are therefore cleanup thresholds, **not hard maximum storage
durations**. Reporting queries exclude data outside their requested window,
and new ingestion rejects events already beyond the event threshold. If a
strict deletion deadline is needed, add and verify a separately scheduled
cleanup. Pausing delivery does not automatically delete retained records.

The single state row records the earliest and latest accepted event, the
latest receipt of a newly inserted event, cumulative unique accepted event
count and projected ingest bytes, and the cleanup claim. Duplicate retries do
not advance those counters or receipt freshness. Byte totals use each accepted
event's JSON serialization before projection, without storing that body. These
are operational indicators, **not a Vercel billing ledger**: filtered events,
redelivery, and the provider's measurement can differ.

## Environment configuration

All three variables below are server-only. None may use a `NEXT_PUBLIC_`
prefix, appear in client props, or be committed with secret values.

| Variable | Purpose |
| --- | --- |
| `AUDIENCIAS_LIVE_ENABLED` | Explicitly enable the live feature. Missing or disabled configuration must not accept production events. |
| `AUDIENCIAS_LIVE_NAMESPACE` | Validated storage namespace, separate for production and tests. |
| `AUDIENCIAS_DRAIN_SECRET` | Strong, independently generated HMAC key matching the drain delivery secret. |

Reuse the existing trusted Analytics project/team configuration and the
individual audience access configuration. The live receiver does not require
exporting the historical `VERCEL_ANALYTICS_TOKEN` to a client. Store the new
signature secret only through the approved environment-variable and drain
configuration mechanisms; never print it for verification.

## Vercel configuration and activation

The deployment owner confirmed that the P1 team has a **Pro** plan during
preparation of this change on 9 December 2026. Recheck eligibility if the team
or plan changes. Vercel documents Drains for Pro and Enterprise, excluding
Hobby and Pro Trial.

1. Deploy and verify the receiver and private view with their environment
   configuration before enabling a production drain.
2. In the P1 team's Drains settings, select **Web Analytics** and only project
   `p1-headless-next`; do not select all team projects.
3. Use `https://paginaum.pt/api/audiencias/drain` as the HTTPS destination,
   JSON encoding, no compression, and 100% sampling.
4. Restrict delivery to production where the platform supports that filter
   for Analytics. Independently enforce the production/project/owner/hostname
   checks in the receiver. The general API has environment filter fields,
   while the configuration guide documents the environment selector primarily
   for log drains; confirm the saved behavior rather than assuming it.
5. Configure the matching signature secret and run the official delivery
   test. The REST API uses `delivery.type: "http"`.
6. Confirm the saved scope and observe a real production batch being persisted
   and displayed before declaring the feature active.

The current Vercel documentation names Analytics schema `v2`. Some connector
versions still expose only `v1` in their create/test schemas. Use a supported
configuration path, confirm the version actually saved, and preserve receiver
compatibility with both. Do not bypass connector validation or silently assume
a successful test proves live ingestion.

The official test sends sample events, but the schema documents no reliable
`sample` marker. Use the `x-p1-audiencias-test: 1` custom header only in the
explicit `test_drain` delivery configuration to verify signing/connectivity
without storing samples; remove it from the configuration used to create the
active drain. The current create/test documentation does not require an
`x-vercel-verify` challenge. An automatic creation sample without the custom
header can still be correctly ignored by the scope/time filters. A successful
test is separate from evidence of real production persistence.

## Cost and delivery limits

Vercel's published Drain price, checked on 9 December 2026, is **US$0.50 per
GB**. The billable volume is the uncompressed JSON serialization of each
drained record, irrespective of delivery encoding or compression. Processing,
database usage, existing plan charges, taxes, and other platform resources are
separate. Existing Web Analytics event charges do not disappear when a drain
is enabled.

The previously discussed EUR 5 monthly figure is an indicative incremental
budget, not a quote, a billing cap, or a guarantee. Compare actual provider
usage and charges after activation. Do not infer the final invoice from the
receiver's byte counter alone. Reducing sampling would make the displayed
counts incomplete and requires an explicit product decision.

The documentation confirms batching and the API exposes delivery retry/health
information. It does not provide a latency SLA or a fixed retry schedule for
this view. Measure the actual event-to-receipt delay and retain visible stale
data warnings.

## Rollback

1. **Pause or disable this drain first** in the P1 team's settings. Confirm its
   saved status. This stops future forwarding by this drain and its related
   transfer usage; it does not cancel other services or past charges.
2. Set `AUDIENCIAS_LIVE_ENABLED=false` and redeploy the application if the live
   feature must be disabled. Disabling only the receiver while leaving the
   drain active can cause failed deliveries and continued drain activity.
3. Preserve the existing historical audience panel and individual access
   controls. Use the normal reviewed revert/deployment process for a code
   rollback.
4. Handle retained live data according to the retention policy. Do not drop
   production tables as an incidental part of disabling the feature.

For secret rotation, coordinate receiver deployment and drain delivery
configuration. Never leave a drain sending with a key that the deployed
receiver cannot verify, and never expose either key in logs or source control.

## Release status and verification

**Production activation is pending.** Local type checking and ESLint have
passed during implementation. Do not infer completion of the full test suite,
preview build, deployment, or live delivery from those checks.

The designated preview branch is `feature/audiencias-em-directo`. Its
verification paths are:

- `scripts/audiencias-live-prebuild.cjs`: runs
  `src/services/audiencias-live.test.ts` against local SQLite and, on this
  preview branch, real Turso with isolated temporary test tables. It emits
  `AUDIENCIAS_LIVE SQLITE_TESTS_OK` and
  `AUDIENCIAS_LIVE TURSO_INTEGRATION_OK` only after successful runs. The
  production prebuild runs the SQLite path, not the live Turso test path.
- `scripts/audiencias-live-http-smoke.mjs`: runs after the compiled preview
  build, starts Next.js on loopback, and uses an isolated random namespace and
  synthetic session. It checks private routes, signed test deliveries without
  writes, accepted events and duplicate retries, rolling counts, scope
  filters, compiled page rendering, and session invalidation. It removes only
  its validated temporary tables and emits `AUDIENCIAS_LIVE HTTP_SMOKE_OK` on
  success. It does not validate the public domain or browser cookie behavior.

Before recording activation, confirm the preview gates and production
deployment, check the page on mobile, run the signed delivery test, and verify
the saved drain scope without the test header. Then observe a real batch in
storage and the private view. Record the deployment/commit, drain identifier,
activation time, latest event/receipt times, and initial provider usage without
copying secrets or event bodies. A green endpoint test alone is insufficient.

## Official references

- [Drains: schemas, eligibility, pricing, and billable volume](https://vercel.com/docs/drains)
- [Configuring Drains: destinations, JSON, batch size, sampling, and tests](https://vercel.com/docs/drains/using-drains)
- [Web Analytics event schema](https://vercel.com/docs/drains/reference/analytics)
- [Drain HMAC signature verification](https://vercel.com/docs/drains/security)
- [Create a drain REST API](https://vercel.com/docs/rest-api/drains/create-a-new-drain)
- [Validate drain delivery REST API](https://vercel.com/docs/rest-api/drains/validate-drain-delivery-configuration)
- [Official TypeScript SDK create-drain model](https://github.com/vercel/sdk/blob/main/src/models/createdrainop.ts)
- [Web Analytics pricing](https://vercel.com/docs/analytics/limits-and-pricing)
