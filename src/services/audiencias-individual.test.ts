import { webcrypto } from "node:crypto";
import { NextRequest } from "next/server";
import { POST as access } from "@/app/audiencias/acesso/route";
import { POST as change } from "@/app/audiencias/administracao/alterar/route";
import { POST as logout } from "@/app/audiencias/sair/route";
import { accessIdentity, ACCESS_COOKIE, ACCESS_ADMIN, accessKey, accessHash } from "./audiencias-access-store";
import { audienciasRequestAuthStatus } from "./audiencias-auth";

const origin = "https://paginaum.pt";
const reader = "reader@example.invalid";
let values: Map<string, string>, users: Map<string, string>;
let sent: Array<{To:string; Subject:string; TextBody:string}>;
let unavailable = false;
const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, "crypto");

function request(path: string, body: unknown, cookie?: string, source = origin) {
  return new NextRequest(origin+path, {method:"POST", headers:{Origin:source, "Content-Type":"application/json", ...(cookie?{Cookie:cookie}:{})}, body:JSON.stringify(body)});
}
const cookieOf = (r: Response) => r.headers.get("set-cookie")?.split(";")[0] || "";
const response = (result: unknown) => Response.json([{result}]);
function latestCode(email: string) {
  const item = [...sent].reverse().find(m => m.To === email && m.Subject.includes("Código"));
  const match = item?.TextBody.match(/Código de utilização única: ([A-F0-9]{12})/);
  if (!match) throw new Error("No simulated code");
  return match[1];
}
async function send(email: string) {
  const r = await access(request("/audiencias/acesso",{action:"code",email}));
  expect(r.status).toBe(200);
  return latestCode(email);
}
const verify = (email: string, code: string) => access(request("/audiencias/acesso",{action:"verify",email,code}));
const update = (email: string,status: string,cookie?: string) => change(request("/audiencias/administracao/alterar",{email,status},cookie));
const identity = (cookie: string) => accessIdentity(new Headers({cookie}));

beforeAll(() => Object.defineProperty(globalThis,"crypto",{configurable:true,value:webcrypto}));
afterAll(() => { if(originalCrypto) Object.defineProperty(globalThis,"crypto",originalCrypto); else Reflect.deleteProperty(globalThis,"crypto"); });
beforeEach(() => {
  jest.replaceProperty(process,"env",{NODE_ENV:"test", AUDIENCIAS_ACCESS_ENABLED:"true", AUDIENCIAS_ACCESS_NAMESPACE:"unit", KV_REST_API_URL:"https://redis.example.invalid", KV_REST_API_TOKEN:"fake-redis", POSTMARK_SERVER_TOKEN:"fake-mail", ADMIN_USERNAME:"legacy", ADMIN_PASSWORD:"old-password", VERCEL_ANALYTICS_TOKEN:"fake-analytics-token-for-tests"});
  values=new Map(); users=new Map(); sent=[]; unavailable=false;
  jest.spyOn(globalThis,"fetch").mockImplementation(async (input,init) => {
    const url=String(input);
    if(url==="https://api.postmarkapp.com/email"){
      sent.push(JSON.parse(String(init?.body)));
      return Response.json({ErrorCode:0});
    }
    if(url!=="https://redis.example.invalid/pipeline" || unavailable) return new Response(null,{status:503});
    const commands=JSON.parse(String(init?.body)) as Array<Array<string|number>>;
    if(commands.length!==1)throw new Error("Expected one atomic Redis command");
    const a=commands[0];
    const [cmd,key,val]=a.map(String);
    if(cmd==="GET") return response(values.get(key)??null);
    if(cmd==="DEL") return response(values.delete(key)?1:0);
    if(cmd==="SET"){ if(a.includes("NX")&&values.has(key))return response(null);values.set(key,val);return response("OK");}
    if(cmd==="HGET")return response(users.get(val)??null);
    if(cmd==="EVAL"){
      const script=key, k=String(a[3]);
      if(script.includes("redis.call('INCR'")){
        const n=Number(values.get(k)||0)+1;values.set(k,String(n));return response(n);
      }
      if(script.includes("d.hash==ARGV[1]")){
        const raw=values.get(k); if(!raw)return response(0);
        const d=JSON.parse(raw);
        if(d.hash===a[4]){values.delete(k);return response(1);}
        d.attempts++;if(d.attempts>=5)values.delete(k);else values.set(k,JSON.stringify(d));return response(0);
      }
      if(script.includes("redis.call('HLEN'")){
        const email=String(a[4]); if(!users.has(email))users.set(email,String(a[5]));
        return response(users.get(email));
      }
      if(script.includes("redis.call('LPUSH'")){
        const email=String(a[5]), raw=users.get(email); if(!raw)return response(0);
        const u=JSON.parse(raw);if(u.status===a[6])return response(2);
        u.status=a[6];u.generation=a[7];u.changedAt=a[8];users.set(email,JSON.stringify(u));return response(1);
      }
    }
    throw new Error("Unexpected fake Redis command");
  });
});
afterEach(() => jest.restoreAllMocks());

test("confirmed request, admin-only approval, individual session, immediate revocation, reapproval and logout",async()=>{
  const code=await send(reader);
  const pending=await verify(reader,code);
  expect(pending.status).toBe(200);
  expect(cookieOf(pending)).toBe("");
  expect(await pending.json()).toMatchObject({ok:true,message:expect.stringContaining("Pedido registado")});
  expect(sent.some(m=>m.To===ACCESS_ADMIN&&m.Subject.includes("Novo pedido"))).toBe(true);
  expect((await verify(reader,code)).status).toBe(401);
  expect((await update(reader,"approved")).status).toBe(403);
  const adminLogin=await verify(ACCESS_ADMIN,await send(ACCESS_ADMIN));
  expect(adminLogin.status).toBe(200);
  expect(adminLogin.headers.get("set-cookie")).toMatch(/HttpOnly/i);
  const admin=cookieOf(adminLogin);
  expect((await identity(admin))?.role).toBe("admin");
  expect((await update(reader,"approved",admin)).status).toBe(200);
  const login=await verify(reader,await send(reader));
  const cookie=cookieOf(login);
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
});
test("rejects foreign origin, forged cookies, legacy shared credentials, and missing configuration",async()=>{
  expect((await access(request("/audiencias/acesso",{action:"code",email:reader},undefined,"https://other.invalid"))).status).toBe(403);
  expect(await identity(ACCESS_COOKIE+"="+"a".repeat(64))).toBeNull();
  expect(await audienciasRequestAuthStatus(new Headers({authorization:"Basic "+Buffer.from("legacy:old-password").toString("base64")}))).toBe("unauthorised");
  delete process.env.KV_REST_API_TOKEN;
  expect(await audienciasRequestAuthStatus(new Headers())).toBe("unconfigured");
  expect((await access(request("/audiencias/acesso",{action:"code",email:reader}))).status).toBe(503);
});
test("single-use code, five wrong attempts and storage outage fail closed",async()=>{
  const code=await send(reader);
  const wrong=code==="AAAAAAAAAAAA"?"BBBBBBBBBBBB":"AAAAAAAAAAAA";
  for(let i=0;i<5;i++)expect((await verify(reader,wrong)).status).toBe(401);
  expect((await verify(reader,code)).status).toBe(401);
  const admin=cookieOf(await verify(ACCESS_ADMIN,await send(ACCESS_ADMIN)));
  unavailable=true;
  expect(await identity(admin)).toBeNull();
  expect(await audienciasRequestAuthStatus(new Headers({cookie:admin}))).toBe("unauthorised");
});
test("expired code and preview restrictions",async()=>{
  const code=await send(reader);
  values.delete(accessKey("code:"+await accessHash(reader)));
  expect((await verify(reader,code)).status).toBe(401);
  process.env.VERCEL_ENV="preview";
  expect((await access(request("/audiencias/acesso",{action:"code",email:reader}))).status).toBe(403);
});
