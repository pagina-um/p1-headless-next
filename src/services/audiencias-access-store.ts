/** Server-only Edge-compatible access store using the journal's existing Turso database.
 * Each environment has its own table. No editorial tables or cached authorisations.
 */
export const ACCESS_COOKIE = "__Secure-p1_audiencias_access";
export const ACCESS_TTL = 8 * 60 * 60;
export const ACCESS_ADMIN = "pavieira@paginaum.pt";
export type AccessUser = { email: string; status: "pending" | "approved" | "revoked"; generation: string; requestedAt: string; changedAt: string };
export type AccessIdentity = { email: string; role: "admin" | "reader"; generation: string };

type Value = string | number | null;
type Statement = { sql: string; args?: Value[] };
type Row = Value[];
const initialised = new Map<string, Promise<void>>();

export function accessEnabled() { return process.env.AUDIENCIAS_ACCESS_ENABLED === "true"; }
function endpoint() {
  const url = new URL((process.env.MYSQL_TURSO_DATABASE_URL || "").trim().replace(/^libsql:/,"https:"));
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) throw new Error("Invalid access database configuration");
  return url.href.replace(/\/+$/,"") + "/v2/pipeline";
}
export function accessConfigured() {
  try {
    endpoint();
    return !!process.env.MYSQL_TURSO_AUTH_TOKEN?.trim() && !!process.env.POSTMARK_SERVER_TOKEN?.trim() &&
      /^[a-zA-Z0-9_-]{1,60}$/.test(process.env.AUDIENCIAS_ACCESS_NAMESPACE || "");
  } catch { return false; }
}
export function accessTableName() {
  const ns = process.env.AUDIENCIAS_ACCESS_NAMESPACE || "";
  if (!/^[a-zA-Z0-9_-]{1,60}$/.test(ns)) throw new Error("Invalid access namespace");
  const environment = process.env.VERCEL_ENV === "production" ? "prod" : "test";
  return "p1_audience_v3_" + environment + "_" + ns;
}
function table() { return '"' + accessTableName() + '"'; }
function wireValue(value: Value) {
  if (value === null) return { type:"null" };
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) throw new Error("Invalid SQL value");
    return { type:"integer", value:String(value) };
  }
  return { type:"text", value };
}
function fromWire(value: unknown): Value {
  if (!value || typeof value !== "object") throw new Error("Invalid access database response");
  const v=value as {type?:string;value?:unknown};
  if (v.type==="null") return null;
  if (v.type==="text" && typeof v.value==="string") return v.value;
  if (v.type==="integer" && (typeof v.value==="string" || typeof v.value==="number") && Number.isSafeInteger(Number(v.value))) return Number(v.value);
  throw new Error("Invalid access database response");
}
/** SQL text is defined exclusively in this server module; every user value is bound. */
async function pipeline(statements: Statement[]): Promise<Row[][]> {
  if (!accessConfigured()) throw new Error("Access service not configured");
  const response = await fetch(endpoint(), {
    method:"POST", cache:"no-store", redirect:"error", signal:AbortSignal.timeout(8000),
    headers:{ Authorization:"Bearer "+process.env.MYSQL_TURSO_AUTH_TOKEN!.trim(), "Content-Type":"application/json" },
    body:JSON.stringify({requests:[...statements.map(s=>({type:"execute",stmt:{sql:s.sql,args:(s.args||[]).map(wireValue)}})),{type:"close"}]}),
  });
  if (!response.ok) throw new Error("Access store unavailable");
  const data = await response.json();
  if (!Array.isArray(data?.results) || data.results.length!==statements.length+1 || data.results.some((r: {type?:string})=>r?.type!=="ok")) throw new Error("Access store unavailable");
  return data.results.slice(0,statements.length).map((r: {response?:{type?:string;result?:{rows?:unknown[]}}})=>{
    if(r.response?.type!=="execute"||!Array.isArray(r.response.result?.rows))throw new Error("Invalid access database response");
    return r.response.result.rows.map(row=>{
      if(!Array.isArray(row))throw new Error("Invalid access database response");
      return row.map(fromWire);
    });
  });
}
async function ensureSchema() {
  const name=accessTableName(), t=table();
  const key=endpoint()+":"+name;
  let init=initialised.get(key);
  if(!init){
    init=pipeline([
      {sql:"CREATE TABLE IF NOT EXISTS "+t+" (kind TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL, expires INTEGER, PRIMARY KEY (kind,id))"},
      {sql:'CREATE INDEX IF NOT EXISTS "'+name+'_expiry" ON '+t+' (expires) WHERE expires IS NOT NULL'},
      // This trigger is part of the same atomic update as a change of permission.
      {sql:'CREATE TRIGGER IF NOT EXISTS "'+name+'_audit" AFTER UPDATE OF payload ON '+t+" WHEN OLD.kind='user' AND json_extract(OLD.payload,'$.status') <> json_extract(NEW.payload,'$.status') BEGIN "+
        "INSERT INTO "+t+" (kind,id,payload,expires) VALUES ('audit',lower(hex(randomblob(16))),json_object('email',NEW.id,'previous',json_extract(OLD.payload,'$.status'),'status',json_extract(NEW.payload,'$.status'),'at',json_extract(NEW.payload,'$.changedAt')),NULL); "+
        "DELETE FROM "+t+" WHERE kind='audit' AND id IN (SELECT id FROM "+t+" WHERE kind='audit' ORDER BY json_extract(payload,'$.at') DESC,id DESC LIMIT -1 OFFSET 1000); END"},
    ]).then(()=>undefined);
    initialised.set(key,init);
    init.catch(()=>initialised.delete(key));
  }
  await init;
}
async function write(sql:string,args:Value[]=[]):Promise<Row[]> {
  await ensureSchema();
  return (await pipeline([{sql,args}]))[0];
}
/** Immediate transactions are forwarded to the primary. Do not rely on replica
 * latency or a locally cached status when deciding whether to reveal data. */
async function readPrimary(sql:string,args:Value[]=[]):Promise<Row[]> {
  await ensureSchema();
  // ROLLBACK and close execute even if SELECT fails; all response statuses must succeed.
  return (await pipeline([{sql:"BEGIN IMMEDIATE"},{sql,args},{sql:"ROLLBACK"}]))[1];
}
export function randomHex(bytes:number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(bytes)),b=>b.toString(16).padStart(2,"0")).join("");
}
export async function accessHash(value:string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,"0")).join("");
}
export function normalEmail(value:unknown):string|null {
  if(typeof value!=="string")return null;
  const email=value.trim().toLowerCase();
  return email.length<=254&&/^[a-z0-9.!#$%&'*+/=?^_{}|~-]+@[a-z0-9.-]+\.[a-z]{2,63}$/.test(email)?email:null;
}
function decodeUser(raw:Value,email?:string):AccessUser {
  if(typeof raw!=="string")throw new Error("Invalid access record");
  const u=JSON.parse(raw) as AccessUser;
  if(normalEmail(u.email)!==u.email || (email&&u.email!==email) || !["pending","approved","revoked"].includes(u.status) || typeof u.generation!=="string" || typeof u.requestedAt!=="string" || typeof u.changedAt!=="string")throw new Error("Invalid access record");
  return u;
}
export async function getAccessUser(email:string):Promise<AccessUser|null> {
  const rows=await readPrimary("SELECT payload FROM "+table()+" WHERE kind='user' AND id=?",[email]);
  return rows.length?decodeUser(rows[0][0],email):null;
}
export async function registerAccessUser(user:AccessUser):Promise<AccessUser|null> {
  const t=table();
  await write("INSERT INTO "+t+" (kind,id,payload,expires) SELECT 'user',?,?,NULL WHERE (SELECT COUNT(*) FROM "+t+" WHERE kind='user')<500 ON CONFLICT(kind,id) DO NOTHING",[user.email,JSON.stringify(user)]);
  return getAccessUser(user.email);
}
export async function listStoredAccessUsers():Promise<AccessUser[]> {
  const rows=await readPrimary("SELECT payload FROM "+table()+" WHERE kind='user' ORDER BY json_extract(payload,'$.requestedAt') DESC,id LIMIT 500");
  return rows.map(r=>decodeUser(r[0]));
}
export async function changeStoredAccess(email:string,status:"approved"|"revoked"):Promise<"changed"|"unchanged"|"missing"> {
  if(email===ACCESS_ADMIN)throw new Error("Invalid permission target");
  const rows=await write("UPDATE "+table()+" SET payload=json_set(payload,'$.status',?,'$.generation',?,'$.changedAt',?) WHERE kind='user' AND id=? AND json_extract(payload,'$.status')<>? RETURNING id",[status,randomHex(16),new Date().toISOString(),email,status]);
  if(rows.length===1)return "changed";
  return await getAccessUser(email)?"unchanged":"missing";
}
export async function accessRate(id:string,seconds:number):Promise<number> {
  const now=Date.now();
  const rows=await write("INSERT INTO "+table()+" (kind,id,payload,expires) VALUES ('rate',?,'1',?) ON CONFLICT(kind,id) DO UPDATE SET payload=CASE WHEN expires<=? THEN '1' ELSE CAST(CAST(payload AS INTEGER)+1 AS TEXT) END,expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING CAST(payload AS INTEGER)",[id,now+seconds*1000,now,now]);
  const count=rows[0]?.[0];
  if(typeof count!=="number"||count<1)throw new Error("Invalid rate counter");
  return count;
}
export async function saveAccessChallenge(id:string,digest:string,seconds:number) {
  await write("INSERT INTO "+table()+" (kind,id,payload,expires) VALUES ('code',?,?,?) ON CONFLICT(kind,id) DO UPDATE SET payload=excluded.payload,expires=excluded.expires",[id,JSON.stringify({hash:digest,attempts:0,consumed:0}),Date.now()+seconds*1000]);
}
export async function consumeAccessChallenge(id:string,digest:string):Promise<boolean> {
  // Single atomic statement: exactly one matching attempt may succeed.
  const rows=await write("UPDATE "+table()+" SET payload=json_set(payload,'$.attempts',CAST(json_extract(payload,'$.attempts') AS INTEGER)+1,'$.consumed',CASE WHEN json_extract(payload,'$.hash')=? THEN 1 ELSE 0 END) WHERE kind='code' AND id=? AND expires>? AND json_extract(payload,'$.consumed')=0 AND json_extract(payload,'$.attempts')<5 RETURNING CAST(json_extract(payload,'$.consumed') AS INTEGER)",[digest,id,Date.now()]);
  return rows.length===1&&rows[0][0]===1;
}
export async function claimAccessNotification(id:string):Promise<string|null> {
  const now=Date.now(),claim=randomHex(16);
  const rows=await write("INSERT INTO "+table()+" (kind,id,payload,expires) VALUES ('notify',?,?,?) ON CONFLICT(kind,id) DO UPDATE SET payload=excluded.payload,expires=excluded.expires WHERE expires<=? RETURNING id",[id,claim,now+120000,now]);
  return rows.length===1?claim:null;
}
export async function finishAccessNotification(id:string,claim:string,sent:boolean) {
  if(sent)await write("UPDATE "+table()+" SET expires=? WHERE kind='notify' AND id=? AND payload=?",[Date.now()+30*86400000,id,claim]);
  else await write("DELETE FROM "+table()+" WHERE kind='notify' AND id=? AND payload=?",[id,claim]);
}
export async function cleanExpiredAccessRecords() {
  const t=table();
  await write("DELETE FROM "+t+" WHERE rowid IN (SELECT rowid FROM "+t+" WHERE expires IS NOT NULL AND expires<=? LIMIT 500)",[Date.now()]);
}
function sessionToken(headers:Pick<Headers,"get">) {
  const cookie=headers.get("cookie");
  if(!cookie||cookie.length>16384)return null;
  const token=cookie.split(";").map(c=>c.trim()).find(c=>c.startsWith(ACCESS_COOKIE+"="))?.slice(ACCESS_COOKIE.length+1);
  return token&&/^[a-f0-9]{64}$/.test(token)?token:null;
}
export async function accessIdentity(headers:Pick<Headers,"get">):Promise<AccessIdentity|null> {
  if(!accessEnabled()||!accessConfigured())return null;
  const token=sessionToken(headers);
  if(!token)return null;
  try {
    const t=table();
    const rows=await readPrimary("SELECT s.payload FROM "+t+" s LEFT JOIN "+t+" u ON u.kind='user' AND u.id=json_extract(s.payload,'$.email') WHERE s.kind='session' AND s.id=? AND s.expires>? AND ((json_extract(s.payload,'$.role')='admin' AND json_extract(s.payload,'$.email')=? AND json_extract(s.payload,'$.generation')='admin') OR (json_extract(s.payload,'$.role')='reader' AND json_extract(s.payload,'$.email')<>? AND json_extract(u.payload,'$.status')='approved' AND json_extract(u.payload,'$.generation')=json_extract(s.payload,'$.generation')))",[await accessHash(token),Date.now(),ACCESS_ADMIN,ACCESS_ADMIN]);
    if(rows.length!==1||typeof rows[0][0]!=="string")return null;
    const session=JSON.parse(rows[0][0]) as AccessIdentity;
    if(normalEmail(session.email)!==session.email||typeof session.generation!=="string")return null;
    if(session.role==="admin"&&session.email===ACCESS_ADMIN&&session.generation==="admin")return session;
    return session.role==="reader"&&session.email!==ACCESS_ADMIN?session:null;
  }catch{return null;}
}
export async function createAccessSession(identity:AccessIdentity) {
  const token=randomHex(32);
  const rows=await write("INSERT INTO "+table()+" (kind,id,payload,expires) VALUES ('session',?,?,?) ON CONFLICT(kind,id) DO NOTHING RETURNING id",[await accessHash(token),JSON.stringify(identity),Date.now()+ACCESS_TTL*1000]);
  if(rows.length!==1)throw new Error("Session not saved");
  return token;
}
export async function deleteAccessSession(headers:Pick<Headers,"get">) {
  const token=sessionToken(headers);
  if(token)await write("DELETE FROM "+table()+" WHERE kind='session' AND id=?",[await accessHash(token)]);
}
