import { webcrypto, randomUUID } from "node:crypto";
import { NextRequest } from "next/server";
import { POST as access } from "@/app/audiencias/acesso/route";
import { POST as change } from "@/app/audiencias/administracao/alterar/route";
import { POST as logout } from "@/app/audiencias/sair/route";
import { accessIdentity, ACCESS_COOKIE, ACCESS_ADMIN, accessTableName, accessHash, listStoredAccessUsers } from "./audiencias-access-store";
import { audienciasRequestAuthStatus } from "./audiencias-auth";

// Use SQLite itself, not a string-matching imitation of permission operations.
// The preview additionally runs the same tests against isolated temporary Turso tables.
const live=process.env.AUDIENCIAS_STORAGE_LIVE_TEST==="true";
const liveAllowed=process.env.VERCEL_ENV==="preview"&&process.env.VERCEL_GIT_COMMIT_REF==="feature/audiencia-acessos-individuais";
if(live&&!liveAllowed)throw new Error("Real storage tests are restricted to the designated preview");
const realURL=live?process.env.MYSQL_TURSO_DATABASE_URL:undefined;
const realToken=live?process.env.MYSQL_TURSO_AUTH_TOKEN:undefined;
const realFetch=globalThis.fetch;
const origin="https://paginaum.pt",reader="reader@example.invalid";
const originalCrypto=Object.getOwnPropertyDescriptor(globalThis,"crypto");
let db:any;
let sent:Array<{To:string;Subject:string;TextBody:string}>;
let unavailable=false;
let namespace="";
let now=Date.now();
let clock:jest.SpyInstance;
const sqlite=(process as unknown as {getBuiltinModule:(name:string)=>{DatabaseSync:new(path:string)=>any}}).getBuiltinModule("node:sqlite");

function request(path:string,body:unknown,cookie?:string,source=origin) {
  return new NextRequest(origin+path,{method:"POST",headers:{Origin:source,"Content-Type":"application/json",...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
}
const cookieOf=(r:Response)=>r.headers.get("set-cookie")?.split(";")[0]||"";
function latestCode(email:string) {
  const item=[...sent].reverse().find(m=>m.To===email&&m.Subject.includes("Código"));
  const match=item?.TextBody.match(/Código de utilização única: ([A-F0-9]{12})/);
  if(!match)throw new Error("No simulated code");
  return match[1];
}
async function send(email:string) {
  const r=await access(request("/audiencias/acesso",{action:"code",email}));
  expect(r.status).toBe(200);
  return latestCode(email);
}
const verify=(email:string,code:string)=>access(request("/audiencias/acesso",{action:"verify",email,code}));
const update=(email:string,status:string,cookie?:string)=>change(request("/audiencias/administracao/alterar",{email,status},cookie));
const identity=(cookie:string)=>accessIdentity(new Headers({cookie}));
function wire(v:unknown) {
  if(v===null)return {type:"null"};
  if(typeof v==="number"&&Number.isSafeInteger(v))return {type:"integer",value:String(v)};
  if(typeof v==="string")return {type:"text",value:v};
  throw new Error("Unsupported test value");
}
function readWire(v:{type:string;value?:string}) {
  if(v.type==="null")return null;
  if(v.type==="integer")return Number(v.value);
  if(v.type==="text")return v.value;
  throw new Error("Unsupported test argument");
}
async function inspect(sql:string,args:Array<string|number>=[]) {
  // Only test-created tables; never an editorial table.
  if(!live){
    const s=db.prepare(sql);s.setReturnArrays(true);
    return s.all(...args) as unknown[][];
  }
  const endpoint=new URL(realURL!.replace(/^libsql:/,"https:")).href.replace(/\/+$/,"")+"/v2/pipeline";
  const r=await realFetch(endpoint,{method:"POST",redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000),headers:{Authorization:"Bearer "+realToken,"Content-Type":"application/json"},body:JSON.stringify({requests:[{type:"execute",stmt:{sql,args:args.map(wire)}},{type:"close"}]})});
  if(!r.ok)throw new Error("Test storage inspection unavailable");
  const j=await r.json();
  if(j.results?.some((x:{type:string})=>x.type!=="ok"))throw new Error("Test storage inspection rejected");
  return (j.results[0].response.result.rows as Array<Array<{type:string;value?:string}>>).map(row=>row.map(readWire));
}
beforeAll(()=>Object.defineProperty(globalThis,"crypto",{configurable:true,value:webcrypto}));
afterAll(()=>{if(originalCrypto)Object.defineProperty(globalThis,"crypto",originalCrypto);else Reflect.deleteProperty(globalThis,"crypto");});
beforeEach(()=>{
  namespace=(live?"live_":"unit_")+randomUUID().replace(/-/g,"");
  jest.replaceProperty(process,"env",{NODE_ENV:"test",AUDIENCIAS_ACCESS_ENABLED:"true",AUDIENCIAS_ACCESS_NAMESPACE:namespace,MYSQL_TURSO_DATABASE_URL:realURL||"libsql://db.example.invalid",MYSQL_TURSO_AUTH_TOKEN:realToken||"fake-sql",POSTMARK_SERVER_TOKEN:"fake-mail",ADMIN_USERNAME:"legacy",ADMIN_PASSWORD:"old-password",VERCEL_ANALYTICS_TOKEN:"fake-analytics-token-for-tests"});
  if(!live)db=new sqlite.DatabaseSync(":memory:");
  now=Date.now();clock=jest.spyOn(Date,"now").mockImplementation(()=>now);
  sent=[];unavailable=false;
  jest.spyOn(globalThis,"fetch").mockImplementation(async(input,init)=>{
    const url=String(input);
    if(url==="https://api.postmarkapp.com/email"){
      sent.push(JSON.parse(String(init?.body)));
      return Response.json({ErrorCode:0});
    }
    if(unavailable)return new Response(null,{status:503});
    if(live)return realFetch(input,init);
    if(url!=="https://db.example.invalid/v2/pipeline")throw new Error("Unexpected test endpoint");
    const body=JSON.parse(String(init?.body));
    const results=[];
    for(const request of body.requests){
      if(request.type==="close"){results.push({type:"ok",response:{type:"close"}});continue;}
      try{
        const s=db.prepare(request.stmt.sql);s.setReturnArrays(true);
        const rows=s.all(...(request.stmt.args||[]).map(readWire)) as unknown[][];
        results.push({type:"ok",response:{type:"execute",result:{rows:rows.map(row=>row.map(wire))}}});
      }catch{results.push({type:"error",error:{message:"Simulated SQL error"}});}
    }
    return Response.json({results,baton:null,base_url:null});
  });
});
afterEach(async()=>{
  if(live){
    // Strict namespace guard. Only the ephemeral test table is removed.
    const name="p1_audience_v3_test_"+namespace;
    if(!/^p1_audience_v3_test_live_[a-f0-9]{32}$/.test(name))throw new Error("Unsafe cleanup target");
    await inspect('DROP TABLE IF EXISTS "'+name+'"');
  }else db.close();
  clock.mockRestore();
  jest.restoreAllMocks();
});

jest.setTimeout(live?120000:10000);
test("confirmed request, admin-only approval, individual session, immediate revocation, reapproval and logout",async()=>{
  const code=await send(reader),pending=await verify(reader,code);
  expect(pending.status).toBe(200);expect(cookieOf(pending)).toBe("");
  expect(await pending.json()).toMatchObject({ok:true,message:expect.stringContaining("Pedido registado")});
  expect(sent.some(m=>m.To===ACCESS_ADMIN&&m.Subject.includes("Novo pedido"))).toBe(true);
  expect((await listStoredAccessUsers())[0]?.status).toBe("pending");
  expect((await verify(reader,code)).status).toBe(401);
  expect((await update(reader,"approved")).status).toBe(403);
  const adminLogin=await verify(ACCESS_ADMIN,await send(ACCESS_ADMIN));
  expect(adminLogin.status).toBe(200);expect(adminLogin.headers.get("set-cookie")).toMatch(/HttpOnly/i);
  const admin=cookieOf(adminLogin);
  expect((await identity(admin))?.role).toBe("admin");
  expect((await update(reader,"approved",admin)).status).toBe(200);
  const login=await verify(reader,await send(reader)),cookie=cookieOf(login);
  expect(cookie.startsWith(ACCESS_COOKIE+"=")).toBe(true);
  expect(await audienciasRequestAuthStatus(new Headers({cookie}))).toBe("authorised");
  expect((await identity(cookie))?.role).toBe("reader");
  expect((await update(reader,"revoked",cookie)).status).toBe(403);
  expect((await update(reader,"revoked",admin)).status).toBe(200);
  expect(await identity(cookie)).toBeNull();
  expect(await audienciasRequestAuthStatus(new Headers({cookie}))).toBe("unauthorised");
  expect((await update(reader,"approved",admin)).status).toBe(200);
  expect(await identity(cookie)).toBeNull();
  const newCookie=cookieOf(await verify(reader,await send(reader)));
  expect((await identity(newCookie))?.role).toBe("reader");
  expect((await logout(request("/audiencias/sair",{},newCookie))).status).toBe(200);
  expect(await identity(newCookie)).toBeNull();
  const audit=await inspect("SELECT COUNT(*) FROM \""+accessTableName()+"\" WHERE kind='audit'");
  expect(audit[0][0]).toBe(3);
});
test("rejects foreign origin, forged cookies, legacy shared credentials, and missing configuration",async()=>{
  expect((await access(request("/audiencias/acesso",{action:"code",email:reader},undefined,"https://other.invalid"))).status).toBe(403);
  expect(await identity(ACCESS_COOKIE+"="+"a".repeat(64))).toBeNull();
  expect(await audienciasRequestAuthStatus(new Headers({authorization:"Basic "+Buffer.from("legacy:old-password").toString("base64")}))).toBe("unauthorised");
  delete process.env.MYSQL_TURSO_AUTH_TOKEN;
  expect(await audienciasRequestAuthStatus(new Headers())).toBe("unconfigured");
  expect((await access(request("/audiencias/acesso",{action:"code",email:reader}))).status).toBe(503);
});
test("single-use code, five wrong attempts and storage outage fail closed",async()=>{
  const code=await send(reader),wrong=code==="AAAAAAAAAAAA"?"BBBBBBBBBBBB":"AAAAAAAAAAAA";
  for(let i=0;i<5;i++)expect((await verify(reader,wrong)).status).toBe(401);
  expect((await verify(reader,code)).status).toBe(401);
  const admin=cookieOf(await verify(ACCESS_ADMIN,await send(ACCESS_ADMIN)));
  unavailable=true;
  expect(await identity(admin)).toBeNull();
  expect(await audienciasRequestAuthStatus(new Headers({cookie:admin}))).toBe("unauthorised");
});
test("expired code and preview restrictions",async()=>{
  const code=await send(reader);
  now+=601000;
  expect((await verify(reader,code)).status).toBe(401);
  process.env.VERCEL_ENV="preview";
  expect((await access(request("/audiencias/acesso",{action:"code",email:reader}))).status).toBe(403);
});
test("a valid code is atomically consumed and a session expires",async()=>{
  const code=await send(ACCESS_ADMIN);
  // Sequential requests always reject replay; concurrent requests must not issue two cookies.
  const results=await Promise.all([verify(ACCESS_ADMIN,code),verify(ACCESS_ADMIN,code)]);
  const cookies=results.map(cookieOf).filter(Boolean);
  expect(cookies).toHaveLength(1);
  expect((await identity(cookies[0]))?.role).toBe("admin");
  now+=8*3600000+1;
  expect(await identity(cookies[0])).toBeNull();
});
test("session token and access code are stored only as digests",async()=>{
  const code=await send(ACCESS_ADMIN);
  const cookie=cookieOf(await verify(ACCESS_ADMIN,code));
  const rows=await inspect("SELECT kind,id,payload FROM \""+accessTableName()+"\" WHERE kind IN ('session','code')");
  const plain=cookie.split("=")[1];
  expect(rows.some(r=>r[0]==="session"&&r[1]===plain)).toBe(false);
  expect(rows.some(r=>r[0]==="session")).toBe(true);
  expect(JSON.stringify(rows).toLowerCase()).not.toContain(code.toLowerCase());
  expect(rows.some(r=>r[0]==="session")).toBe(true);
  expect(await accessHash(plain)).toHaveLength(64);
});
