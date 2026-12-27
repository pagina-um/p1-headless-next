// Operator-only release job. The source is read-only. Never print keys, values,
// credentials or raw provider errors. Only the dedicated production release runs it.
import { randomUUID } from "node:crypto";

const env = process.env;
const phase = process.argv[2];
if (env.VERCEL_ENV !== "production" || env.VERCEL_GIT_COMMIT_REF !== "main" ||
    !env.VERCEL_GIT_COMMIT_MESSAGE?.includes("[edition-" + phase + "]")) process.exit(0);
const run = phase + "-" + randomUUID();
let step = "start";
const assert = (ok) => { if (!ok) throw Error("Verification failed"); };

async function post(origin, token, body) {
  assert(token && origin);
  const url = new URL(origin);
  assert(url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash);
  const response = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(25000),
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error("HTTP_" + response.status);
  return response.json();
}
async function source(commands) {
  assert(commands.every(([cmd]) => ["SCAN","GET","HGETALL","PTTL"].includes(cmd)));
  const replies = await post(env.KV_REST_API_URL.replace(/\/+$/, "") + "/pipeline", env.KV_REST_API_TOKEN, commands);
  assert(Array.isArray(replies) && replies.length === commands.length);
  return replies.map(r => { assert(r && !r.error && "result" in r); return r.result; });
}
async function db(queries) {
  const requests = queries.map(([sql,...args]) => ({ type: "execute", stmt: { sql,
    args: args.map(v => ({type:"text", value:String(v)})) }}));
  const {results} = await post(env.MYSQL_TURSO_DATABASE_URL.trim().replace(/^libsql:/,"https:").replace(/\/+$/,"") + "/v2/pipeline",
    env.MYSQL_TURSO_AUTH_TOKEN.trim(), { requests: [...requests,{type:"close"}] });
  assert(results?.length === queries.length+1 && results.every(r=>r.type==="ok"));
  return results.slice(0,-1).map(r=>r.response.result.rows.map(row=>row.map(cell=>cell.value)));
}

const fixed = new Map([
  ["grid-state","previous"],["grid-state-cultura","culture"],["p1-home-cultura-clicks-v1","cultureClicks"],
  ["p1-home-video-v1","video"],["p1-home-video-v1-slots","slots"],["p1-home-video-v1-clicks","videoClicks"],
  ["memoria:desk:v1","memory"],["revistas:published:v1","weekly"],["revistas:cultura:published:v1","supplement"],
  ["datapolis:radar:v1","radar"],["{datapolis-banner-v1}:all","banner"],
]);
function kind(k) {
  if (fixed.has(k)) return fixed.get(k);
  if (/^datapolis:v1:[a-z0-9-]+$/.test(k)) return "projects";
  if (/^\{datapolis-banner-v1\}:\d{4}-\d{2}-\d{2}$/.test(k)) return "banner";
  if (/^revistas:(cultura:)?audiencia:v1:\d+$/.test(k)) return "previous";
  if (/^tts:\d+$/.test(k)) return "audio";
  if (/^tts:(error:\d+|batch_running)$/.test(k)) return "temporary";
  if (/^audiencias:v2:consulta:[a-f0-9]{64}$/.test(k)) return "reports";
  if (/^audiencias:v1:login:\d+:[a-f0-9]{64}$/.test(k)) return "limit";
  return null;
}
const isHash = k => ["slots","videoClicks","weekly","supplement","banner"].includes(kind(k)) || k.startsWith("revistas:") ;
async function inventory() {
  const keys = new Set(fixed.keys());
  let cursor = "0";
  const seen = new Set();
  do {
    assert(!seen.has(cursor) && seen.size < 1000);
    seen.add(cursor);
    const [page] = await source([["SCAN",cursor,"COUNT",500]]);
    assert(Array.isArray(page) && Array.isArray(page[1]) && /^\d+$/.test(String(page[0])));
    for (const k of page[1]) if (typeof k === "string" && kind(k)) keys.add(k);
    cursor = String(page[0]);
  } while (cursor !== "0");
  return Array.from(keys).sort();
}
async function read(keys) {
  const at = Date.now();
  const raw = await source(keys.flatMap(k => [[isHash(k)?"HGETALL":"GET",k],["PTTL",k]]));
  const rows = [];
  for (const [i,k] of keys.entries()) {
    const data = raw[2*i], ttl = Number(raw[2*i+1]);
    assert(Number.isSafeInteger(ttl) && ttl >= -2);
    if (ttl === -2 || ttl === 0) continue;
    assert(data !== null);
    const until = ttl < 0 ? 0 : at+ttl;
    const add = (field,v) => {
      assert(typeof field === "string" && typeof v === "string");
      rows.push({k,f:field,v,until,group:kind(k)});
    };
    if (!isHash(k)) add("",data);
    else if (Array.isArray(data)) {
      assert(data.length%2===0);
      for (let j=0;j<data.length;j+=2) add(data[j],data[j+1]);
    } else {
      assert(typeof data==="object");
      for (const [f,v] of Object.entries(data)) add(f,v);
    }
  }
  return rows;
}
function validate(row) {
  const {v,group} = row;
  if (["videoClicks","cultureClicks","limit","banner"].includes(group)) {
    assert(/^\d+$/.test(v) && Number.isSafeInteger(Number(v)));
  } else if (!["temporary","previous"].includes(group)) {
    const data = JSON.parse(v);
    assert(data && typeof data==="object");
    if (group==="culture") assert(Array.isArray(data.blocks) && data.blocks.length>0);
    if (group==="memory") assert(Array.isArray(data.history) && Array.isArray(data.draft));
    if (group==="projects") assert(Array.isArray(data.history));
    if (["weekly","supplement"].includes(group)) assert(String(data.number)===row.f && data.pdfUrl);
  }
}
function chunks(rows) {
  const result = [];
  let size=0;
  for (const row of rows) {
    const bytes=Buffer.byteLength(JSON.stringify(row));
    if (!result.length || result.at(-1).length>=50 || size+bytes>650000) {
      result.push([]);size=0;
    }
    result.at(-1).push(row);
    size+=bytes;
  }
  return result;
}
async function backup(rows) {
  for (const part of chunks(rows)) {
    const stored = await db(part.map(({k,f,v,until})=>[
      "INSERT INTO p1_import_v1(batch,k,f,v,until_ms) VALUES(?,?,?,?,?) RETURNING v",run,k,f,v,until]));
    assert(stored.every((r,i)=>r.length===1 && r[0][0]===part[i].v));
    const copy = await db(part.map(({k,f})=>[
      "SELECT v,CAST(until_ms AS TEXT) FROM p1_import_v1 WHERE batch=? AND k=? AND f=?",run,k,f]));
    assert(copy.every((r,i)=>r.length===1 && r[0][0]===part[i].v && Number(r[0][1])===part[i].until));
  }
}
async function activate(rows) {
  // The baseline is the last verified upstream value. Live writers never change it.
  await db([[`CREATE TABLE IF NOT EXISTS p1_store_v1 (
    k TEXT NOT NULL, f TEXT NOT NULL, v TEXT NOT NULL, until_ms INTEGER NOT NULL DEFAULT 0,
    rev TEXT NOT NULL, previous TEXT, baseline TEXT, PRIMARY KEY(k,f))`]]);
  const imported = rows.filter(r=>r.k!=="grid-state" &&
    (phase!=="editorial" || !["temporary","audio","reports","limit"].includes(r.group)));
  let changes=0, counters=0;
  for (const part of chunks(imported)) {
    const updates=part.map(({k,f,v,until,group})=>{
      const counter=["cultureClicks","videoClicks","limit"].includes(group);
      if (counter) counters++;
      // New readings go on top of the historical delta. A second run cannot
      // count the same delta twice. Never replace a live conflicting edit.
      const update = counter
        ? `v=CAST(CAST(v AS INTEGER)+CAST(excluded.v AS INTEGER)-CAST(coalesce(baseline,'0') AS INTEGER) AS TEXT),
           baseline=excluded.v,rev=excluded.rev WHERE CAST(excluded.v AS INTEGER)>CAST(coalesce(baseline,'0') AS INTEGER)`
        : `v=excluded.v,baseline=excluded.v,rev=excluded.rev,until_ms=excluded.until_ms
           WHERE v=baseline AND excluded.v<>baseline`;
      return [`INSERT INTO p1_store_v1(k,f,v,until_ms,rev,baseline)
        SELECT k,f,v,until_ms,?,v FROM p1_import_v1 WHERE batch=? AND k=? AND f=?
        ON CONFLICT(k,f) DO UPDATE SET ${update} RETURNING rev`,randomUUID(),run,k,f];
    });
    const applied=await db(updates);
    changes+=applied.filter(r=>r.length).length;
    const checks=await db(part.map(({k,f})=>[
      `SELECT CAST(s.baseline=b.v AS TEXT),CAST(s.v=b.v AS TEXT),CAST(CAST(s.v AS INTEGER)>=CAST(b.v AS INTEGER) AS TEXT)
       FROM p1_store_v1 s JOIN p1_import_v1 b ON b.k=s.k AND b.f=s.f
       WHERE b.batch=? AND b.k=? AND b.f=?`,run,k,f]));
    checks.forEach(([result],i)=>{
      const group=part[i].group;
      step="compare-"+group;
      assert(result);
      if (["cultureClicks","videoClicks","limit"].includes(group)) assert(result[2]==="1");
      else if (!["temporary","reports"].includes(group)) assert(result[0]==="1");
      if (applied[i].length && !["cultureClicks","videoClicks","limit"].includes(group)) assert(result[1]==="1");
    });
  }
  console.info("P1_TRANSFER active verified",imported.length,"applied",changes,"counter fields",counters);
}

async function checkEditorial() {
  // Read only coarse validation counts. No private fields in the log.
  const tests = [
    ["front-page", "SELECT CAST(json_array_length(layout,'$.blocks') AS TEXT) FROM p1_front_page_v1 WHERE id=1",1],
    ["culture", "SELECT CAST(json_array_length(v,'$.blocks') AS TEXT) FROM p1_store_v1 WHERE k='grid-state-cultura'",1],
    ["weekly-002", "SELECT CAST(count(*) AS TEXT) FROM p1_store_v1 WHERE k='revistas:published:v1' AND f='2' AND json_extract(v,'$.number')=2",1],
    ["magazines", "SELECT CAST(count(*) AS TEXT) FROM p1_magazine_counts_v1 WHERE check_after=0 AND json_extract(archive,'$.total')>0",4],
    ["clicks", "SELECT CAST(count(*) AS TEXT) FROM p1_store_v1 WHERE k='{datapolis-banner-v1}:all' AND instr(f,':')=0",1],
  ];
  if (phase==="services" || phase==="verify") {
    tests.push(["audio", "SELECT CAST(count(*) AS TEXT) FROM p1_store_v1 WHERE k GLOB 'tts:[0-9]*' AND json_extract(v,'$.blobUrl') IS NOT NULL",1]);
    tests.push(["magazine archive", "SELECT CAST(count(DISTINCT k) AS TEXT) FROM p1_store_v1 WHERE k GLOB 'revistas:*audiencia:v1:*' AND f='total'",4]);
  }
  for (const [label,sql,minimum] of tests) {
    step="health-"+label;
    const [[row]]=await db([[sql]]);
    assert(row && Number(row[0])>=minimum);
    console.info("P1_TRANSFER health",label,"ok");
  }
}

// Final cutover check. No access to the former service or writes to live records.
// Keep a single consistent snapshot across the four durable tables, including
// edits and accepted clicks since the legacy copies. Omit expiring state.
async function checkpoint() {
  step="verify-source-coverage";
  const [[coverage]] = await db([[`
    WITH durable AS (SELECT DISTINCT k,f FROM p1_import_v1
      WHERE until_ms=0 AND batch LIKE 'capture-%' AND k<>'grid-state')
    SELECT CAST(count(*) AS TEXT),
      CAST(sum(CASE WHEN s.baseline IS NULL THEN 1 ELSE 0 END) AS TEXT)
    FROM durable d LEFT JOIN p1_store_v1 s ON s.k=d.k AND s.f=d.f`]]);
  assert(Number(coverage[0])>0 && coverage[1]==="0");
  console.info("P1_TRANSFER original durable fields accounted for",coverage[0]);
  step="verify-magazine-fields";
  const [[match]] = await db([[`
    WITH archive AS (
      SELECT 'revistas:' || CASE m.series WHEN 'cultura' THEN 'cultura:' ELSE '' END ||
        'audiencia:v1:' || m.issue AS k, j.key AS f, CAST(j.value AS TEXT) AS v
      FROM p1_magazine_counts_v1 AS m, json_each(m.archive) AS j
      WHERE (m.series='semanal' AND CAST(m.issue AS INTEGER) BETWEEN 1 AND 3)
        OR (m.series='cultura' AND CAST(m.issue AS INTEGER)=1)
    ), source AS (
      SELECT k,f,v FROM p1_store_v1 WHERE k GLOB 'revistas:*audiencia:v1:*'
    )
    SELECT CAST((SELECT count(*) FROM source) AS TEXT),
      CAST((SELECT count(*) FROM (SELECT * FROM source EXCEPT SELECT * FROM archive)) AS TEXT),
      CAST((SELECT count(*) FROM (SELECT * FROM archive EXCEPT SELECT * FROM source)) AS TEXT)`]]);
  assert(Number(match[0])>=4 && match[1]==="0" && match[2]==="0");
  console.info("P1_TRANSFER original magazine fields equal",match[0]);
  step="checkpoint-schema";
  await db([[`CREATE TABLE IF NOT EXISTS p1_recovery_v1 (
    batch TEXT NOT NULL,section TEXT NOT NULL,k TEXT NOT NULL,f TEXT NOT NULL,
    body TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (batch,section,k,f))`]]);
  const [[banner]]=await db([["SELECT name FROM sqlite_master WHERE type='table' AND name='p1_banner_clicks_v1'"]]);
  const image = `SELECT 'store' AS section,k,f,
      json_object('v',v,'rev',rev,'previous',previous,'baseline',baseline,'until_ms',until_ms) AS body
      FROM p1_store_v1 WHERE until_ms=0
    UNION ALL SELECT 'front', CAST(id AS TEXT),'',
      json_object('layout',layout,'original',original,'previous',previous,'revision',revision,'changed_at',changed_at)
      FROM p1_front_page_v1
    UNION ALL SELECT 'magazine',series,issue,
      json_object('archive',archive,'original',original,'live',live,'first_ms',first_ms,'check_after',check_after)
      FROM p1_magazine_counts_v1` +
    (banner ? " UNION ALL SELECT 'click',day,slug,json_object('clicks',clicks) FROM p1_banner_clicks_v1" : "");
  step="checkpoint-copy";
  // A single short transaction prevents concurrent increments from producing a
  // false mismatch. Only counts and sections travel back over the connection.
  const [,,diff,sections] = await db([
    ["BEGIN IMMEDIATE"],
    ["INSERT INTO p1_recovery_v1(batch,section,k,f,body) SELECT ?,section,k,f,body FROM ("+image+")",run],
    [`WITH live AS (${image}), copy AS (SELECT section,k,f,body FROM p1_recovery_v1 WHERE batch=?)
      SELECT CAST((SELECT count(*) FROM (SELECT * FROM live EXCEPT SELECT * FROM copy)) AS TEXT),
        CAST((SELECT count(*) FROM (SELECT * FROM copy EXCEPT SELECT * FROM live)) AS TEXT)`,run],
    ["SELECT section,CAST(count(*) AS TEXT) FROM p1_recovery_v1 WHERE batch=? GROUP BY section",run],
    ["COMMIT"],
  ]);
  step="checkpoint-readback";
  assert(diff[0][0]==="0" && diff[0][1]==="0");
  const totals=Object.fromEntries(sections);
  assert(totals.front==="1" && Number(totals.magazine)>=4 && Number(totals.store)>0);
  const [[saved]]=await db([["SELECT CAST(count(*) AS TEXT) FROM p1_recovery_v1 WHERE batch=? AND json_valid(body)",run]]);
  assert(Number(saved[0])===sections.reduce((n,[,v])=>n+Number(v),0));
  console.info("P1_TRANSFER verified recovery rows",saved[0],"differences 0");
}

async function main() {
  if (phase==="verify") {
    await checkEditorial();
    await checkpoint();
    console.info("P1_TRANSFER complete",phase);
    return;
  }
  assert(phase==="services" || phase==="editorial");
  step="inventory";
  const keys=(await inventory()).filter(k=>phase!=="editorial" || !["temporary","audio","reports","limit","previous"].includes(kind(k)));
  console.info("P1_TRANSFER selected keys",keys.length);
  step="schema";
  await db([[`CREATE TABLE IF NOT EXISTS p1_import_v1 (
    batch TEXT NOT NULL,k TEXT NOT NULL,f TEXT NOT NULL,v TEXT NOT NULL,until_ms INTEGER NOT NULL,
    created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(batch,k,f))`]]);
  const counts={}, rows=[];
  for (let i=0;i<keys.length;i+=20) {
    step="source-"+i;
    const part=await read(keys.slice(i,i+20));
    for (const row of part) {
      step="validate-"+row.group;
      validate(row);
      counts[row.group]=(counts[row.group]||0)+1;
    }
    step="backup-"+i;
    await backup(part);
    rows.push(...part);
  }
  console.info("P1_TRANSFER verified backup",phase,rows.length,JSON.stringify(counts));
  step="integrity";
  assert(counts.culture && counts.weekly && counts.banner && rows.some(r=>r.group==="weekly" && r.f==="2"));
  const [[check]] = await db([["SELECT CAST(count(*) AS TEXT) FROM p1_import_v1 WHERE batch=?",run]]);
  assert(Number(check[0])===rows.length);
  step="apply";
  await activate(rows);
  await checkEditorial();
  console.info("P1_TRANSFER complete",phase);
}
main().catch(e=>{
  console.error("P1_TRANSFER stopped",step,/^HTTP_\d+$/.test(e?.message)?e.message:"check");
  process.exitCode=1;
});
