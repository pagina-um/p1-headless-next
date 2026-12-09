// Isolated checks: never print credentials, response bodies, endpoint URLs or addresses.
const {spawnSync}=require("node:child_process");
const preview=process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feature/audiencia-acessos-individuais";
if(process.env.AUDIENCIAS_ACCESS_ENABLED!=="true"||(!preview&&process.env.VERCEL_ENV!=="production"))process.exit(0);
const missing=["MYSQL_TURSO_DATABASE_URL","MYSQL_TURSO_AUTH_TOKEN","POSTMARK_SERVER_TOKEN","AUDIENCIAS_ACCESS_NAMESPACE"].filter(k=>!process.env[k]?.trim());
if(missing.length){console.error("AUDIENCIA_ACCESS CONFIG_MISSING: "+missing.join(", "));process.exit(1);}
const args=["node_modules/jest/bin/jest.js","--runInBand","--runTestsByPath"];
function test(paths,env){
  const run=spawnSync(process.execPath,[...args,...paths],{stdio:"inherit",env:{...process.env,...env}});
  if(run.status!==0)process.exit(1);
}
test(["src/services/audiencias-individual.test.ts","src/services/audiencias-auth.test.ts","src/services/audiencias-access.test.ts","src/services/audiencias-session.test.ts"],{AUDIENCIAS_STORAGE_LIVE_TEST:"false"});
console.log("AUDIENCIA_ACCESS SQLITE_TESTS_OK");
if(preview){
  test(["src/services/audiencias-individual.test.ts"],{AUDIENCIAS_STORAGE_LIVE_TEST:"true"});
  console.log("AUDIENCIA_ACCESS TURSO_INTEGRATION_OK");
}
(async()=>{
  // The actual server token is checked without exposing server details.
  const status=await fetch("https://api.postmarkapp.com/server",{headers:{"X-Postmark-Server-Token":process.env.POSTMARK_SERVER_TOKEN.trim(),Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(8000)});
  if(!status.ok)throw new Error("POSTMARK_AUTH");
  await status.body?.cancel();
  console.log("AUDIENCIA_ACCESS POSTMARK_AUTH_OK");
  if(preview){
    const test=await fetch("https://api.postmarkapp.com/email",{method:"POST",headers:{"X-Postmark-Server-Token":"POSTMARK_API_TEST","Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({From:"Página UM <"+(process.env.EMAIL_FROM_ADDRESS||"geral@paginaum.pt")+">",To:"test@blackhole.postmarkapp.com",Subject:"Audiência — teste de formato",TextBody:"Mensagem de teste sem código.",MessageStream:"outbound",TrackOpens:false,TrackLinks:"None"}),redirect:"error",signal:AbortSignal.timeout(8000)});
    if(!test.ok||(await test.json()).ErrorCode!==0)throw new Error("POSTMARK_FORMAT");
    console.log("AUDIENCIA_ACCESS POSTMARK_FORMAT_OK");
  }
})().catch(()=>{console.error("AUDIENCIA_ACCESS PREFLIGHT_FAILED");process.exitCode=1;});
