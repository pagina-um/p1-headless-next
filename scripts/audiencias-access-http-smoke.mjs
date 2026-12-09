// Build-time smoke check for the protected preview; never prints tokens, cookies or codes.
import {spawn} from "node:child_process";
import {createServer} from "node:net";
import {randomBytes,randomUUID,createHash} from "node:crypto";
import {setTimeout as pause} from "node:timers/promises";
if(process.env.VERCEL_ENV!=="preview"||process.env.VERCEL_GIT_COMMIT_REF!=="feature/audiencia-acessos-individuais"||process.env.AUDIENCIAS_ACCESS_ENABLED!=="true")process.exit(0);
const namespace="http_"+randomUUID().replace(/-/g,"");
const name="p1_audience_v3_test_"+namespace;
const table='"'+name+'"';
const admin="pavieira@paginaum.pt";
const reader="reader@example.invalid";
const sha=s=>createHash("sha256").update(s).digest("hex");
const cookieName="__Secure-p1_audiencias_access";
let stage="CONFIG",child,exit=false,clean=false;
const check=(condition,label)=>{if(!condition)throw new Error(label)};
const endpoint=new URL(process.env.MYSQL_TURSO_DATABASE_URL.trim().replace(/^libsql:/,"https:")).href.replace(/\/+$/,"")+"/v2/pipeline";
async function sql(q,args=[]){
  const res=await fetch(endpoint,{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000),headers:{Authorization:"Bearer "+process.env.MYSQL_TURSO_AUTH_TOKEN.trim(),"Content-Type":"application/json"},body:JSON.stringify({requests:[{type:"execute",stmt:{sql:q,args:args.map(v=>typeof v==="number"?{type:"integer",value:String(v)}:{type:"text",value:v})}},{type:"close"}]})});
  check(res.ok,"DB_HTTP");const j=await res.json();check(Array.isArray(j.results)&&j.results.every(r=>r.type==="ok"),"DB_RESULT");
}
function headers(res){check(/\bno-store\b/.test(res.headers.get("cache-control")||"")&&/\bprivate\b/.test(res.headers.get("cache-control")||""),"PRIVATE_CACHE");check(/\bnoindex\b/.test(res.headers.get("x-robots-tag")||""),"NOINDEX");}
async function run(){
  stage="START";
  const port=await new Promise((resolve,reject)=>{const s=createServer();s.once("error",reject);s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p))})});
  const base="http://127.0.0.1:"+port,origin="http://localhost:"+port;
  child=spawn(process.execPath,["node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{stdio:"ignore",env:{...process.env,NODE_ENV:"production",AUDIENCIAS_ACCESS_NAMESPACE:namespace,VERCEL_ANALYTICS_TOKEN:"",KV_REST_API_URL:"",KV_REST_API_TOKEN:""}});
  child.on("exit",()=>{exit=true});
  async function req(path,opts={}){
    return fetch(base+path,{...opts,headers:{Host:"localhost:"+port,...(opts.headers||{})},redirect:"manual",cache:"no-store",signal:AbortSignal.timeout(15000)});
  }
  async function post(path,body,cookie,from=origin){return req(path,{method:"POST",headers:{Origin:from,"Content-Type":"application/json",...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)})}
  let login;
  for(let i=0;i<40&&!exit;i++){try{login=await req("/audiencias/entrar");if(login.status===200)break;}catch{}await pause(500)}
  check(login?.status===200,"START_LOGIN");
  stage="ANONYMOUS";
  check((await login.text()).includes("Entrar / pedir acesso"),"LOGIN_UI");
  const link=await req("/audiencia");check([307,308].includes(link.status)&&(link.headers.get("location")||"").endsWith("/audiencias"),"MENU_REDIRECT");
  const unauth=await req("/audiencias/dados");headers(unauth);check(unauth.status===401,"DATA_PRIVATE");
  const blocked=await req("/audiencias/administracao");headers(blocked);check(blocked.status===401,"ADMIN_PRIVATE");
  const page=await req("/audiencias");check(page.status===307&&(page.headers.get("location")||"").endsWith("/audiencias/entrar"),"LOGIN_REDIRECT");
  check((await post("/audiencias/acesso",{action:"verify",email:admin,code:"000000000000"},undefined,"https://other.invalid")).status===403,"ORIGIN");
  stage="SESSION";
  // A deliberately invalid attempt creates only the isolated test table.
  clean=true;
  const invalid=await post("/audiencias/acesso",{action:"verify",email:admin,code:"000000000000"});check(invalid.status===401,"BAD_CODE");
  // Exercise the real HTTP login with a synthetic one-use challenge in the isolated database.
  // Never obtain or reuse a real user's OTP.
  const code=randomBytes(6).toString("hex");
  await sql("INSERT INTO "+table+" (kind,id,payload,expires) VALUES ('code',?,?,?) ON CONFLICT(kind,id) DO UPDATE SET payload=excluded.payload,expires=excluded.expires",[sha(admin),JSON.stringify({hash:sha(admin+":"+code),attempts:0,consumed:0}),Date.now()+600000]);
  const accepted=await post("/audiencias/acesso",{action:"verify",email:admin,code});headers(accepted);check(accepted.status===200&&(await accepted.json()).signedIn===true,"LOGIN");
  const session=accepted.headers.getSetCookie().find(s=>s.startsWith(cookieName+"="));
  check(session&&/;\s*HttpOnly/i.test(session)&&/;\s*Secure/i.test(session)&&/;\s*SameSite=Strict/i.test(session)&&/;\s*Path=\/audiencias/i.test(session),"COOKIE_FLAGS");
  const adminCookie=session.split(";")[0];
  check((await post("/audiencias/acesso",{action:"verify",email:admin,code})).status===401,"REPLAY");
  const adminPage=await req("/audiencias/administracao",{headers:{Cookie:adminCookie}});headers(adminPage);check(adminPage.status===200&&(await adminPage.text()).includes("Gestão de acessos"),"ADMIN_PAGE");
  const allowed=await req("/audiencias",{headers:{Cookie:adminCookie}});headers(allowed);check(allowed.status===200&&(await allowed.text()).includes("Gerir acessos"),"PANEL_PAGE");
  stage="REVOCATION";
  const gen=randomBytes(16).toString("hex"),token=randomBytes(32).toString("hex"),when=new Date().toISOString();
  await sql("INSERT INTO "+table+" (kind,id,payload,expires) VALUES ('user',?,?,NULL)",[reader,JSON.stringify({email:reader,status:"approved",generation:gen,requestedAt:when,changedAt:when})]);
  await sql("INSERT INTO "+table+" (kind,id,payload,expires) VALUES ('session',?,?,?)",[sha(token),JSON.stringify({email:reader,role:"reader",generation:gen}),Date.now()+600000]);
  const readerCookie=cookieName+"="+token;
  const readerPage=await req("/audiencias",{headers:{Cookie:readerCookie}});check(readerPage.status===200,"READER_AUTH");
  check((await post("/audiencias/administracao/alterar",{email:reader,status:"revoked"},readerCookie)).status===403,"READER_ADMIN_DENIED");
  check((await post("/audiencias/administracao/alterar",{email:reader,status:"revoked"},adminCookie)).status===200,"ADMIN_REVOKE");
  const revoked=await req("/audiencias/dados",{headers:{Cookie:readerCookie}});headers(revoked);check(revoked.status===401,"REVOKED_DATA_DENIED");
  check((await post("/audiencias/sair",{},adminCookie)).status===200,"LOGOUT");
  check((await req("/audiencias/dados",{headers:{Cookie:adminCookie}})).status===401,"LOGOUT_DENIED");
  console.log("AUDIENCIA_ACCESS HTTP_SMOKE_OK");
  if(process.env.AUDIENCIAS_ACCESS_DELIVERY_TEST==="true"){
    stage="MAIL_DELIVERY";
    const response=await fetch("https://api.postmarkapp.com/email",{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),headers:{Accept:"application/json","Content-Type":"application/json","X-Postmark-Server-Token":process.env.POSTMARK_SERVER_TOKEN.trim()},body:JSON.stringify({From:"Página UM <"+(process.env.EMAIL_FROM_ADDRESS||"geral@paginaum.pt")+">",To:admin,Subject:"[TESTE] PÁGINA UM | Validação do painel Audiência",TextBody:"Mensagem técnica de teste do sistema de acesso ao painel privado de audiências. Não contém códigos de autenticação nem requer qualquer acção.",MessageStream:"outbound",TrackOpens:false,TrackLinks:"None"})});
    const result=await response.json();check(response.ok&&result.ErrorCode===0&&typeof result.MessageID==="string","MAIL_ACCEPTED");
    console.log("AUDIENCIA_ACCESS REAL_MAIL_ACCEPTED");
    // Delivery confirmation, if already available, without displaying message metadata.
    let delivered=false;
    for(let i=0;i<5;i++){
      await pause(1500);
      try{const r=await fetch("https://api.postmarkapp.com/messages/outbound/"+encodeURIComponent(result.MessageID)+"/details",{headers:{Accept:"application/json","X-Postmark-Server-Token":process.env.POSTMARK_SERVER_TOKEN.trim()},redirect:"error",signal:AbortSignal.timeout(4000)});
      if(r.ok){const d=await r.json();if(d.MessageEvents?.some(x=>x.Type==="Delivered")){delivered=true;break;}}}catch{}
    }
    console.log(delivered?"AUDIENCIA_ACCESS MAIL_SERVER_DELIVERED":"AUDIENCIA_ACCESS MAIL_DELIVERY_PENDING");
  }
}
try{await run()}catch(e){console.error("AUDIENCIA_ACCESS HTTP_SMOKE_FAILED "+stage);process.exitCode=1}
finally{if(child&&!exit)child.kill();if(clean){try{check(/^p1_audience_v3_test_http_[a-f0-9]{32}$/.test(name),"CLEANUP_SCOPE");await sql("DROP TABLE IF EXISTS "+table)}catch{console.error("AUDIENCIA_ACCESS HTTP_CLEANUP_FAILED");process.exitCode=1}}}
