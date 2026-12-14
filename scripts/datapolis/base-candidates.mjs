// Read-only collection of candidates for editorial review. No database writes.
// The official IMPIC REST API requires a separately approved token.
// Never put a token in a URL, repository, command line, log or public artifact.
import assert from "node:assert/strict";

const endpoint = "https://www.base.gov.pt/APIBase2V2/GetInfoContrato";
const normalize = value => String(value ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const relevant = row => /\b(?:natal|natalicio[s]?|natalicia[s]?|passagem\s+d[eo]\s+ano|fim\s+d[eo]\s+ano|reveillon|ano\s+novo)\b/u.test(
  normalize([row.objectoContrato, row.descContrato].filter(Boolean).join(" "))
);
function extract(payload) {
  const rows = Array.isArray(payload) ? payload : payload && typeof payload === "object" && "idContrato" in payload ? [payload] : null;
  if (!rows || rows.some(r => !r || typeof r !== "object" || !/^\d+$/.test(String(r.idContrato ?? "")) || typeof r.objectoContrato !== "string")) {
    throw Error("Unexpected BASE response; inspect the official schema before proceeding.");
  }
  const ids = new Map();
  for (const row of rows) {
    const id = String(row.idContrato);
    const previous = ids.get(id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(row)) throw Error("Conflicting repeated contract ID; review source.");
    ids.set(id, row);
  }
  const candidates = [...ids.values()].filter(relevant).map(row => ({
    idContrato: String(row.idContrato),
    objectoContrato: row.objectoContrato,
    dataPublicacao: typeof row.dataPublicacao === "string" ? row.dataPublicacao : null,
    dataCelebracaoContrato: typeof row.dataCelebracaoContrato === "string" ? row.dataCelebracaoContrato : null,
    source: "https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=" + String(row.idContrato),
  }));
  return { scanned: ids.size, candidates };
}
function selfTest() {
  const a = { idContrato: "1", objectoContrato: "Iluminação de Natal" };
  const b = { idContrato: "2", objectoContrato: "Estudo sobre natalidade" };
  const c = { idContrato: "3", objectoContrato: "Fogo-de-artifício da Passagem de Ano" };
  assert.deepEqual(extract([a,b,c,a]).candidates.map(r=>r.idContrato),["1","3"]);
  assert.equal(extract([a,b,c,a]).scanned,3);
  assert.throws(()=>extract({error:"Invalid Token"}));
  assert.throws(()=>extract([a,{...a,objectoContrato:"changed"}]));
  assert.throws(()=>extract([{idContrato:"x",objectoContrato:"Natal"}]));
  assert.equal(extract([]).scanned,0);
  assert.equal(extract(c).candidates.length,1);
  console.log("BASE candidate collector: 7 checks passed; no network or credentials used.");
}
async function run(days) {
  const token=process.env.BASE_API_TOKEN;
  if (!token || /[\r\n]/.test(token)) throw Error("BASE_API_TOKEN not configured in the authorized runtime.");
  const url=new URL(endpoint);
  url.searchParams.set("numDias",String(days));
  // No redirects: never forward credentials to another host.
  const response=await fetch(url,{headers:{"_AcessToken":token,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(90000)});
  if (!response.ok) throw Error("BASE returned HTTP "+response.status+"; no data modified.");
  if (!response.headers.get("content-type")?.toLowerCase().includes("json")) throw Error("Unexpected BASE content type.");
  const reader=response.body?.getReader();
  if(!reader) throw Error("BASE response has no body.");
  const chunks=[]; let bytes=0;
  try {
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      bytes+=value.byteLength;
      if(bytes>64*1024*1024){await reader.cancel();throw Error("BASE response exceeded safe limit; reduce the query window.");}
      chunks.push(Buffer.from(value));
    }
  } finally { reader.releaseLock(); }
  let payload;
  try {payload=JSON.parse(Buffer.concat(chunks).toString("utf8"));} catch {throw Error("BASE response was not valid JSON.");}
  const result=extract(payload);
  // Intended for authorized local review; never log this output in public CI.
  console.log(JSON.stringify({retrievedAt:new Date().toISOString(),requestedDays:days,coverageVerified:false,editorialReviewRequired:true,...result},null,2));
}
try {
  const args=process.argv.slice(2);
  if(args.length===1 && args[0]==="--self-test")selfTest();
  else {
    if(args.length>1 || (args.length===1 && !/^(?:[1-7])$/.test(args[0])))throw Error("Use 1–7 days, or --self-test.");
    await run(Number(args[0]??"1"));
  }
} catch(error) {
  // Avoid propagating a network error that could include sensitive headers.
  const safe=error instanceof Error && /^(?:BASE |BASE_API_TOKEN |Unexpected BASE |Conflicting repeated |Use )/.test(error.message);
  console.error(safe ? error.message : "Collection failed; no data modified.");
  process.exitCode=1;
}
