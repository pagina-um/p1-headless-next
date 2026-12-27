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
async function main() {
  step="inventory";
  const keys=await inventory();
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
  console.info("P1_TRANSFER complete",phase);
}
main().catch(e=>{
  console.error("P1_TRANSFER stopped",step,/^HTTP_\d+$/.test(e?.message)?e.message:"check");
  process.exitCode=1;
});
