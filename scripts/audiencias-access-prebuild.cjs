// Isolated checks: never print credentials, response bodies, endpoint URLs or addresses.
const {spawnSync}=require("node:child_process");
const {randomUUID}=require("node:crypto");
const preview=process.env.VERCEL_ENV==="preview" && process.env.VERCEL_GIT_COMMIT_REF==="feature/audiencia-acessos-individuais";
if(process.env.AUDIENCIAS_ACCESS_ENABLED!=="true" || (!preview && process.env.VERCEL_ENV!=="production"))process.exit(0);
const run=spawnSync(process.execPath,["node_modules/jest/bin/jest.js","--runInBand","--runTestsByPath","src/services/audiencias-individual.test.ts","src/services/audiencias-auth.test.ts","src/services/audiencias-access.test.ts","src/services/audiencias-session.test.ts"],{stdio:"inherit",env:{...process.env}});
if(run.status!==0)process.exit(1);
function fail(code){const e=new Error(code);e.safeCode=code;throw e}
async function request(url,opts,label){
  let res;
  try { res=await fetch(url,{...opts,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(8000)}); }
  catch(e) { const known=["ENOTFOUND","EAI_AGAIN","ECONNREFUSED","ECONNRESET","UND_ERR_CONNECT_TIMEOUT","CERT_HAS_EXPIRED","UNABLE_TO_VERIFY_LEAF_SIGNATURE"];const code=known.includes(e?.cause?.code)?e.cause.code:e?.name==="TimeoutError"?"TIMEOUT":"NETWORK";fail(label+"_"+code); }
  if(!res.ok){await res.body?.cancel().catch(()=>{});fail(label+"_HTTP_"+res.status);}
  return res;
}
function redisError(raw,label){
  const msg=String(raw?.error||"");
  if(/archiv|inactive|disabled|suspend|deleted|not found|does not exist|not exist|not active/i.test(msg))fail(label+"_DATABASE_INACTIVE_OR_MISSING");
  if(/quota|limit exceeded|maximum|billing|payment|usage limit|daily limit|monthly limit/i.test(msg))fail(label+"_QUOTA_OR_BILLING");
  if(/maintenance|temporar|unavailable|timeout|connection/i.test(msg))fail(label+"_UNAVAILABLE");
  if(/WRONGPASS|NOAUTH|invalid token|unauthorized|authentication|invalid credentials|forbidden|invalid password/i.test(msg))fail(label+"_AUTH");
  if(/READONLY|read.only|NOPERM|permission/i.test(msg))fail(label+"_PERMISSION");
  if(/unknown command|unsupported/i.test(msg))fail(label+"_COMMAND");
  fail(label+"_REJECTED");
}
async function redisCheck(){
  const url=process.env.KV_REST_API_URL.trim().replace(/\/+$/,"");
  const parsed=new URL(url);
  if(parsed.protocol!=="https:"||parsed.username||parsed.password||parsed.search||parsed.hash)fail("REDIS_URL_FORMAT");
  // Classify provider and response shape without revealing endpoints, keys or contents.
  const provider=parsed.hostname.endsWith(".upstash.io")?"UPSTASH":parsed.hostname.endsWith(".vercel-storage.com")?"VERCEL_STORAGE":"OTHER";
  console.log("AUDIENCIA_ACCESS REDIS_PROVIDER_"+provider+"_"+(parsed.pathname==="/"?"ROOT":"PATH"));
  const token=process.env.KV_REST_API_TOKEN.trim();
  const key="p1:audiencia:access:v2:test:"+process.env.AUDIENCIAS_ACCESS_NAMESPACE+":smoke:"+randomUUID();
  const headers={"Content-Type":"application/json",Authorization:"Bearer "+token};
  function shape(v){
    if(v===null)return "NULL";
    if(Array.isArray(v))return "ARRAY_"+v.length+(v.length===1?"_"+shape(v[0]):"");
    if(typeof v!=="object")return typeof v==="string"?(v==="PONG"?"PONG":v==="OK"?"OK":"STRING"):typeof v;
    return "OBJECT_"+["result","error","message","data","success","status","code","results"].filter(k=>Object.hasOwn(v,k)).map(k=>k.toUpperCase()+"_"+(v[k]===null?"NULL":Array.isArray(v[k])?"ARRAY":typeof v[k])).join("_");
  }
  async function checkRead(suffix,opts,label){
    try{
      const res=await request(url+suffix,opts,label);
      const j=await res.json();
      console.log("AUDIENCIA_ACCESS "+label+"_SHAPE_"+shape(j));
      if(j?.error)redisError(j,label);
    }catch(e){console.error("AUDIENCIA_ACCESS "+(e.safeCode||label+"_UNKNOWN"));}
  }
  // These probes do not write or read any editorial key.
  await Promise.all([
    checkRead("",{method:"POST",headers,body:JSON.stringify(["GET",key])},"REDIS_BODY_GET"),
    checkRead("/get/"+encodeURIComponent(key),{method:"GET",headers},"REDIS_PATH_GET"),
    checkRead("/pipeline",{method:"POST",headers,body:JSON.stringify([["GET",key]])},"REDIS_PIPELINE_GET"),
    checkRead("/pipeline",{method:"POST",headers,body:JSON.stringify([["PING"]])},"REDIS_PIPELINE_PING")
  ]);
  async function redis(a){
    const label="REDIS_"+a[0];
    const res=await request(url+"/pipeline",{method:"POST",headers,body:JSON.stringify([a])},label);
    let j;
    try{j=await res.json();}catch{fail(label+"_NON_JSON");}
    if(!Array.isArray(j)||j.length!==1||!j[0]||typeof j[0]!=="object"){
      console.error("AUDIENCIA_ACCESS "+label+"_SHAPE_"+shape(j));
      fail(label+"_PIPELINE_CONTRACT");
    }
    if(j[0].error||!("result" in j[0]))redisError(j[0],label);
    return j[0].result;
  }
  let saved=false;
  try{
    if(await redis(["SET",key,"test","EX",60,"NX"])!=="OK")fail("REDIS_SET_CONTRACT");
    saved=true;
    console.log("AUDIENCIA_ACCESS REDIS_SET_OK");
    if(await redis(["GET",key])!=="test")fail("REDIS_GET_CONTRACT");
    if(await redis(["EVAL","return redis.call('GET',KEYS[1])",1,key])!=="test")fail("REDIS_EVAL_CONTRACT");
    if(await redis(["EVAL","local x=redis.call('GET',KEYS[1]); if x==ARGV[1] then redis.call('DEL',KEYS[1]); return 1 end; return 0",1,key,"test"])!==1)fail("REDIS_ATOMIC_CONTRACT");
    if(await redis(["GET",key])!==null)fail("REDIS_DELETE_CONTRACT");
    console.log("AUDIENCIA_ACCESS REDIS_OK");
  }finally{if(saved){try{await redis(["DEL",key]);}catch(e){console.error("AUDIENCIA_ACCESS REDIS_CLEANUP_TTL");}}}
}
async function tursoCheck(){
  const url=process.env.MYSQL_TURSO_DATABASE_URL?.trim(),token=process.env.MYSQL_TURSO_AUTH_TOKEN?.trim();
  if(!url||!token){console.log("AUDIENCIA_ACCESS TURSO_NOT_CONFIGURED");return;}
  const parsed=new URL(url.replace(/^libsql:/,"https:"));
  if(parsed.protocol!=="https:"||parsed.username||parsed.password||parsed.search||parsed.hash)fail("TURSO_URL_FORMAT");
  // Read-only, no schema creation or production data access.
  const endpoint=parsed.href.replace(/\/+$/,"")+"/v2/pipeline";
  const res=await request(endpoint,{method:"POST",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({requests:[{type:"execute",stmt:{sql:"SELECT 1 AS health"}},{type:"close"}]})},"TURSO_READ");
  const data=await res.json();
  if(data?.results?.[0]?.type!=="ok"||data.results[0]?.response?.result?.rows?.[0]?.[0]?.value!=="1")fail("TURSO_READ_CONTRACT");
  console.log("AUDIENCIA_ACCESS TURSO_READ_OK");
}
async function mailCheck(){
  const status=await request("https://api.postmarkapp.com/server",{headers:{"X-Postmark-Server-Token":process.env.POSTMARK_SERVER_TOKEN.trim(),Accept:"application/json"}},"POSTMARK_AUTH");
  // Response can contain secrets. Never parse or print it.
  await status.body?.cancel();
  console.log("AUDIENCIA_ACCESS POSTMARK_AUTH_OK");
  const test=await request("https://api.postmarkapp.com/email",{method:"POST",headers:{"X-Postmark-Server-Token":"POSTMARK_API_TEST","Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({From:"Página UM <"+(process.env.EMAIL_FROM_ADDRESS||"geral@paginaum.pt")+">",To:"test@blackhole.postmarkapp.com",Subject:"Audiência — teste de formato",TextBody:"Mensagem de teste sem código.",MessageStream:"outbound",TrackOpens:false,TrackLinks:"None"})},"POSTMARK_FORMAT");
  if((await test.json()).ErrorCode!==0)fail("POSTMARK_FORMAT_REJECTED");
  console.log("AUDIENCIA_ACCESS POSTMARK_FORMAT_OK");
}
(async()=>{
  const missing=["KV_REST_API_URL","KV_REST_API_TOKEN","POSTMARK_SERVER_TOKEN","AUDIENCIAS_ACCESS_NAMESPACE"].filter(k=>!process.env[k]?.trim());
  if(missing.length){console.error("AUDIENCIA_ACCESS CONFIG_MISSING: "+missing.join(", "));fail("CONFIG");}
  if(!preview)return; // No production build writes or mail.
  console.log("AUDIENCIA_ACCESS CONFIG_OK");
  // Check independently; a storage failure should not conceal mail configuration errors.
  const checks=await Promise.allSettled([redisCheck(),mailCheck(),tursoCheck()]);
  for(const [i,c] of checks.entries())if(c.status==="rejected")console.error("AUDIENCIA_ACCESS "+(c.reason?.safeCode||["REDIS_UNKNOWN","POSTMARK_UNKNOWN","TURSO_UNKNOWN"][i]));
  if(checks.slice(0,2).some(c=>c.status==="rejected"))fail("PREFLIGHT_FAILED");
})().catch(e=>{console.error("AUDIENCIA_ACCESS "+(e.safeCode||"PREFLIGHT_FAILED"));process.exitCode=1;});
