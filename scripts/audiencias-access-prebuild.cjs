// Isolated checks: never print credentials, response bodies, or addresses.
const {spawnSync}=require("node:child_process");
const {randomUUID}=require("node:crypto");
const preview=process.env.VERCEL_ENV==="preview" && process.env.VERCEL_GIT_COMMIT_REF==="feature/audiencia-acessos-individuais";
if(process.env.AUDIENCIAS_ACCESS_ENABLED!=="true" || (!preview && process.env.VERCEL_ENV!=="production"))process.exit(0);
const run=spawnSync(process.execPath,["node_modules/jest/bin/jest.js","--runInBand","--runTestsByPath","src/services/audiencias-individual.test.ts","src/services/audiencias-auth.test.ts","src/services/audiencias-access.test.ts","src/services/audiencias-session.test.ts"],{stdio:"inherit",env:{...process.env}});
if(run.status!==0)process.exit(1);
(async()=>{
  const missing=["KV_REST_API_URL","KV_REST_API_TOKEN","POSTMARK_SERVER_TOKEN","AUDIENCIAS_ACCESS_NAMESPACE"].filter(k=>!process.env[k]);
  if(missing.length){console.error("AUDIENCIA_ACCESS CONFIG_MISSING: "+missing.join(", "));throw Error("CONFIG");}
  if(!preview)return; // No production build writes or mail.
  console.log("AUDIENCIA_ACCESS CONFIG_OK");
  const key="p1:audiencia:access:v2:test:"+process.env.AUDIENCIAS_ACCESS_NAMESPACE+":smoke:"+randomUUID();
  async function redis(a){
    const res=await fetch(process.env.KV_REST_API_URL,{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(5000),headers:{"Content-Type":"application/json",Authorization:"Bearer "+process.env.KV_REST_API_TOKEN},body:JSON.stringify(a)});
    if(!res.ok)throw Error("REDIS");
    const j=await res.json();if(j.error)throw Error("REDIS");return j.result;
  }
  console.log("AUDIENCIA_ACCESS REDIS_CHECK");
  try{
    if(await redis(["SET",key,"test","EX",60,"NX"])!=="OK"||await redis(["GET",key])!=="test")throw Error("REDIS");
    if(await redis(["EVAL","return redis.call('GET',KEYS[1])",1,key])!=="test")throw Error("REDIS_EVAL");
  }finally{await redis(["DEL",key]);}
  console.log("AUDIENCIA_ACCESS REDIS_OK");
  console.log("AUDIENCIA_ACCESS POSTMARK_AUTH_CHECK");
  const status=await fetch("https://api.postmarkapp.com/server",{headers:{"X-Postmark-Server-Token":process.env.POSTMARK_SERVER_TOKEN,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(6000)});
  if(!status.ok)throw Error("POSTMARK_AUTH");
  await status.body?.cancel();
  console.log("AUDIENCIA_ACCESS POSTMARK_AUTH_OK");
  console.log("AUDIENCIA_ACCESS POSTMARK_FORMAT_CHECK");
  const test=await fetch("https://api.postmarkapp.com/email",{method:"POST",headers:{"X-Postmark-Server-Token":"POSTMARK_API_TEST","Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({From:"Página UM <"+(process.env.EMAIL_FROM_ADDRESS||"geral@paginaum.pt")+">",To:"test@blackhole.postmarkapp.com",Subject:"Audiência — teste de formato",TextBody:"Mensagem de teste sem código.",MessageStream:"outbound",TrackOpens:false,TrackLinks:"None"}),redirect:"error",signal:AbortSignal.timeout(6000)});
  if(!test.ok||(await test.json()).ErrorCode!==0)throw Error("POSTMARK_FORMAT");
  console.log("AUDIENCIA_ACCESS POSTMARK_FORMAT_OK");
})().catch(()=>{console.error("AUDIENCIA_ACCESS PREFLIGHT_FAILED (configuration, storage or mail)");process.exitCode=1;});
