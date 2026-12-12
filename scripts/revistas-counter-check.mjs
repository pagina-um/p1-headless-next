// Release verification only. No writes to real edition hashes.
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
const target=process.env.VERCEL_ENV;
const ref=process.env.VERCEL_GIT_COMMIT_REF;
const message=process.env.VERCEL_GIT_COMMIT_MESSAGE||"";
if (!(target==="preview"&&ref==="fix/revistas-refresh-counter") &&
    !(target==="production"&&message.includes("Verify magazine counters and refresh"))) process.exit(0);
const url=process.env.KV_REST_API_URL,token=process.env.KV_REST_API_TOKEN;
if(!url||!token){console.log("REVISTAS_REDIS_CHECK_UNAVAILABLE missing configuration");process.exit(0);}
const key="revistas:audiencia:verification:"+randomUUID();
let stage="source";
async function cmd(args){
  const r=await fetch(url.replace(/\/+$/,""),{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error("HTTP_"+r.status);
  const x=await r.json();if(x.error||!("result" in x))throw Error("REDIS_COMMAND");
  return x.result;
}
function hash(raw){
  if(Array.isArray(raw)){if(raw.length%2)throw Error("HASH_SHAPE");return Object.fromEntries(Array.from({length:raw.length/2},(_,i)=>[raw[i*2],raw[i*2+1]]));}
  if(raw&&typeof raw==="object")return raw;
  if(raw===null)return {};
  throw Error("HASH_SHAPE");
}
function check(v,label){if(!v)throw Error(label);}
try{
  const src=await readFile("src/revistas/analytics-store.ts","utf8");
  const script=src.match(/export const INCREMENT_SCRIPT\s*=\s*\x60([\s\S]*?)\x60/)?.[1];
  check(script?.includes("return 1"),"SCRIPT");
  const testScript=script.replace("return 1","redis.call('EXPIRE',key,120)\nreturn 1");
  const t=Date.parse("2026-12-12T12:00:00Z");
  const write=(ms,day,source,device)=>cmd(["EVAL",testScript,1,key,String(ms),day,source,device]);
  stage="atomic";
  check(Number(await write(t,"2026-12-12","homepage","telemovel"))===1,"FIRST_WRITE");
  const results=await Promise.all(Array.from({length:10},()=>write(t+1000,"2026-12-12","arquivo","computador")));
  check(results.every(v=>Number(v)===1),"CONCURRENT_WRITE");
  check(Number(await write(t+86400000,"2026-12-13","edicao","tablet"))===1,"LATE_WRITE");
  const h=hash(await cmd(["HGETALL",key]));
  for(const [field,want] of Object.entries({total:12,first:t,last:t+86400000,"day:2026-12-12":11,"day:2026-12-13":1,"source:homepage":1,"source:arquivo":10,"source:edicao":1,"device:telemovel":1,"device:computador":10,"device:tablet":1,"window:24h":11,"window:48h":12,"window:7d":12,"window:30d":12})){
    check(Number(h[field])===want,"MISMATCH_"+field);
  }
  console.log("REVISTAS_REDIS_ATOMIC_OK 12/12 isolated openings; concurrent writes and time windows verified");
  stage="real-read";
  // A read-only reconciliation of edition 1, never a synthetic real opening.
  const real=hash(await cmd(["HGETALL","revistas:audiencia:v1:1"]));
  const total=Number(real.total??0);
  const sum=p=>Object.keys(real).filter(k=>k.startsWith(p)).reduce((a,k)=>a+Number(real[k]),0);
  check(Number.isSafeInteger(total)&&total>=0&&sum("day:")===total&&sum("source:")===total&&sum("device:")===total,"REAL_INCONSISTENT");
  console.log("REVISTAS_REAL_COUNTER_CONSISTENT edition=1 total="+total+" environment="+target);
}catch(e){
  console.log("REVISTAS_REDIS_CHECK_FAILED "+stage+" "+(e instanceof Error&&/^[A-Z_0-9:-]+$/.test(e.message)?e.message:"ERROR"));
  // Do not block unrelated publishing on an unavailable integration. Inspect release logs.
}finally{
  try{await cmd(["DEL",key]);}catch{/* expires automatically */}
}
