// Read-only audit: public data and public search only; no private data, no model calls.
// On the audit preview, log coverage gaps separately from numerical checks.
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { PROJECTOS, projectoHref } from "@/projectos/registry";
import { catalog } from "../../admin/datapolis/catalogo";
import { getCatalogue } from "./dados";
import { decodeMortality, completeDailyPeriod } from "./live";

const enabled=process.env.DATAPOLIS_PUBLIC_SOURCE_SMOKE==="1" ||
  (process.env.VERCEL_ENV==="preview" && ["fix/datapolis-auditoria-cobertura", "fix/datapolis-perguntas-fontes","fix/datapolis-imigracao-arquivos","fix/datapolis-educacao-saude","fix/datapolis-urgencias-fontes","fix/datapolis-classes-arquivo"].includes(process.env.VERCEL_GIT_COMMIT_REF ?? ""));
const audit=enabled?describe:describe.skip;
const sha=(b:Buffer)=>createHash("sha256").update(b).digest("hex");
async function fetchPublic(url:string,init?:RequestInit){
  const res=await fetch(url,{...init,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
  if(!res.ok||!res.body)throw Error("HTTP "+res.status);
  const reader=res.body.getReader(), chunks:Uint8Array[]=[];
  let size=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.length;
    if(size>32000000){await reader.cancel();throw Error("Public source exceeds audit limit");}
    chunks.push(value);
  }
  const b=Buffer.concat(chunks);
  if(!b.length)throw Error("Empty public source");
  return b[0]===31&&b[1]===139?gunzipSync(b,{maxOutputLength:32000000}):b;
}
function json(b:Buffer){return JSON.parse(b.toString("utf8"));}
function detail(e:unknown){return e instanceof Error ? e.message.slice(0,100) : "Unavailable";}
function shape(v:unknown,depth=0):unknown{
  if(v===null)return "null";
  if(Array.isArray(v))return {type:"array",length:v.length,first:depth<3&&v.length?shape(v[0],depth+1):undefined};
  if(typeof v==="object")return {type:"object",keys:Object.keys(v as object).slice(0,30),count:Object.keys(v as object).length,fields:depth<2?Object.fromEntries(Object.entries(v as object).slice(0,16).map(([k,x])=>[k,shape(x,depth+1)])):undefined};
  return typeof v;
}
async function limited<T>(items:readonly T[],fn:(item:T)=>Promise<void>){
  let i=0;
  await Promise.all(Array.from({length:5},async()=>{while(i<items.length)await fn(items[i++]);}));
}
audit("DataPolis public coverage audit",()=>{
  test("enumerates the complete current registry and independently checks public source probes",async()=>{
    const slugs=PROJECTOS.map(p=>p.slug);
    const eligible=slugs.filter(s=>s!=="corpus");
    const c=await getCatalogue();
    const counts=eligible.map(slug=>{
      const es=c.entries.filter(e=>e.project===slug);
      return {slug,entries:es.length,direct:es.filter(e=>e.live||e.kind==="table"&&e.project==="atlas-demografico").length,manifest:es.filter(e=>e.id.startsWith("publico-")).length};
    });
    console.info("DATAPOLIS COVERAGE CATALOGUE",JSON.stringify({registered:slugs.length,eligible:eligible.length,catalogue:c.projects.length,counts}));
    const statuses:{slug:string;status:string;bytes?:number;digest?:string;shape?:unknown}[]=[];
    await limited(eligible,async slug=>{
      const p=catalog[slug];
      if(!p){statuses.push({slug,status:"missing registered source"});return;}
      try{
        const b=await fetchPublic(p.probe);
        let schema:unknown;
        if(p.probe.endsWith(".json")||p.probe.endsWith("/edicao")||p.probe.endsWith("/edicao-publica"))schema=shape(json(b),2);
        statuses.push({slug,status:"read",bytes:b.length,digest:sha(b),shape:schema});
      }catch(e){statuses.push({slug,status:detail(e)});}
    });
    for(const result of statuses.sort((a,b)=>a.slug.localeCompare(b.slug)))console.info("DATAPOLIS COVERAGE SOURCE",JSON.stringify(result));
    expect(new Set(c.projects.map(p=>p.slug))).toEqual(new Set(slugs));
    expect(statuses.length).toBe(eligible.length);
    // A readable probe is not a certification of all tables or dimensions.
  },180000);
  test("documents actual public formats for priority-source expansion",async()=>{
    const urls={
      admissionsMeta:"https://atlas-dos-internamentos.pav-1969.chatgpt.site/dados/indice.json",
      admissionsCatalogue:"https://atlas-dos-internamentos.pav-1969.chatgpt.site/dados/catalogo.atlas",
      economicCatalogue:"https://p1-memoria-economica-portugal.pav-1969.chatgpt.site/dados/catalogo.json",
      economicMap:"https://p1-memoria-economica-portugal.pav-1969.chatgpt.site/dados/mapa-series.json",
      statisticsIndex:"https://p1-memoria-estatistica-portugal.pav-1969.chatgpt.site/dados/indice.json",
      courtMeta:"https://datapolis-tribunal-de-contas-p1.pav-1969.chatgpt.site/meta.json",
      courtSearch:"https://datapolis-tribunal-de-contas-p1.pav-1969.chatgpt.site/pesquisa.json",
      caseLawMeta:"https://atlas-jurisprudencia-pagina-um.pav-1969.chatgpt.site/meta.json",
    };
    await limited(Object.entries(urls),async ([label,url])=>{
      try{
        const b=await fetchPublic(url);
        const value=json(b);
        const sample=label==="admissionsMeta"?
          {width:value.width,years:value.years,units:Array.isArray(value.units)?value.units.slice(0,2):undefined}:
          label==="admissionsCatalogue"?(Array.isArray(value)?value.slice(0,3):Object.fromEntries(Object.entries(value).slice(0,12).map(([k,v])=>[k,Array.isArray(v)?v.slice(0,2):typeof v==="object"?shape(v,2):v]))):
          label==="economicCatalogue"?(Array.isArray(value)?value.slice(0,2):Object.fromEntries(Object.entries(value).slice(0,3).map(([k,v])=>[k,Array.isArray(v)?v.slice(0,1):shape(v,2)]))):
          label==="statisticsIndex"&&Array.isArray(value)?{groups:Array.from(new Set(value.map(x=>String(x.k)))),frequencies:Array.from(new Set(value.map(x=>String(x.q)))),first:value.slice(0,2)}:
          label==="economicMap"?{groups:Array.from(new Set(Object.values(value))).slice(0,30)}:undefined;
        console.info("DATAPOLIS PUBLIC SCHEMA",label,JSON.stringify({bytes:b.length,sha256:sha(b),shape:shape(value),sample}).slice(0,5500));
      }catch(e){console.info("DATAPOLIS PUBLIC SCHEMA",label,JSON.stringify({error:detail(e)}));}
    });
  },70000);

  test("validates the real application route and evidence against the complete original mortality series",async()=>{
    const source=decodeMortality(json(await fetchPublic("https://observatorio-mortalidade-sico.pav-1969.chatgpt.site/api/edicao")));
    const rows=source.filter(r=>r[0].startsWith("2021"));
    expect(completeDailyPeriod(rows,"2021","2021")).toBe(true);
    const maximum=Math.max(...rows.map(r=>r[1]));
    const days=rows.filter(r=>r[1]===maximum).map(r=>r[0]);
    const question="Qual foi o dia com mais mortes em 2021?";
    const {POST}=await import("./route");
    const {resolvePlan,planSchema}=await import("./resolver");
    const response=await POST(new Request("https://paginaum.pt/datapolis/perguntas",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://paginaum.pt"},body:JSON.stringify({question})}));
    expect(response.status).toBe(200);
    const reply=await response.json();
    expect(reply.via).toBe("directa");
    expect(typeof reply.proof).toBe("string");
    expect(String(reply.text)).toContain(String(maximum));
    for(const d of days)expect(String(reply.text)).toContain(d.split("-").reverse().join("/"));
    expect(reply.points).toEqual(rows);
    const proof=new URL(reply.proof,"https://paginaum.pt");
    const plan=planSchema.parse(JSON.parse(Buffer.from(proof.searchParams.get("q")!,"base64url").toString("utf8")));
    const data=await resolvePlan(plan);
    expect(data.rows).toEqual(rows);
    expect(data.highlight).toEqual(days);
    console.info("DATAPOLIS APPLICATION ROUTE VERIFIED",JSON.stringify({maximum,days,rows:data.rows.length,proof:true}));
  },90000);

  // The externally hosted production URL is a separate observation. A network
  // denial must not be reported as a successful public check or be bypassed.
  test("records the external production page and query outcome separately",async()=>{
    const question="Qual foi o dia com mais mortes em 2021?";
    try{
      const b=await fetchPublic("https://paginaum.pt/datapolis");
      const missing=PROJECTOS.filter(p=>!b.toString("utf8").includes(projectoHref(p))).map(p=>p.slug);
      console.info("DATAPOLIS PUBLIC PAGE",JSON.stringify({status:"read",missing}));
      expect(missing).toEqual([]);
    }catch(error){
      if(detail(error)!=="HTTP 429"&&detail(error)!=="HTTP 403")throw error;
      console.info("DATAPOLIS PUBLIC PAGE",JSON.stringify({status:"not verified",reason:detail(error)}));
    }
    try{
      const source=decodeMortality(json(await fetchPublic("https://observatorio-mortalidade-sico.pav-1969.chatgpt.site/api/edicao")));
      const rows=source.filter(r=>r[0].startsWith("2021"));
      expect(completeDailyPeriod(rows,"2021","2021")).toBe(true);
      const maximum=Math.max(...rows.map(r=>r[1]));
      const days=rows.filter(r=>r[1]===maximum).map(r=>r[0]);
      const reply=json(await fetchPublic("https://paginaum.pt/datapolis/perguntas",{method:"POST",headers:{"Content-Type":"application/json","Origin":"https://paginaum.pt"},body:JSON.stringify({question})}));
      expect(reply.via).toBe("directa");
      expect(typeof reply.proof).toBe("string");
      expect(String(reply.text)).toContain(String(maximum));
      for(const d of days)expect(String(reply.text)).toContain(d.split("-").reverse().join("/"));
      console.info("DATAPOLIS PRODUCTION QUESTION",JSON.stringify({status:"verified",maximum,days,proof:true}));
    }catch(error){
      if(detail(error)!=="HTTP 429"&&detail(error)!=="HTTP 403")throw error;
      console.info("DATAPOLIS PRODUCTION QUESTION",JSON.stringify({status:"not verified",reason:detail(error)}));
    }
  },80000);
  test("examines the public admissions aggregate format before adding diagnosis and unit queries",async()=>{
    const base="https://atlas-dos-internamentos.pav-1969.chatgpt.site";
    const meta=json(await fetchPublic(base+"/dados/indice.json"));
    const codes=json(await fetchPublic(base+"/dados/catalogo.atlas"));
    const block=await fetchPublic(base+"/dados/b0.atlas");
    expect(block.toString("ascii",0,4)).toBe("ATL1");
    const n=block.readUInt32LE(8),off=12+4*(meta.width+1),values=off+2*(n+n%2);
    const start=block.readUInt32LE(12),end=block.readUInt32LE(16);
    expect(values+4*n).toBeLessThanOrEqual(block.length);
    expect(end).toBeLessThanOrEqual(n);
    const perRange:Record<string,{count:number;sum:number;firstKeys:number[]}>={};
    const yearUnit=meta.years.length*meta.units.length;
    const perUnit=Array.from({length:meta.units.length},()=>0);
    for(let i=start;i<end;i++){
      const key=block.readUInt16LE(off+2*i),v=block.readUInt32LE(values+4*i);
      const range=String(Math.floor(key/yearUnit));
      const b=perRange[range]??(perRange[range]={count:0,sum:0,firstKeys:[]});
      b.count++;b.sum+=v;if(b.firstKeys.length<8)b.firstKeys.push(key);
      if(key<yearUnit)perUnit[Math.floor(key/meta.years.length)]+=v;
    }
    console.info("DATAPOLIS ADMISSIONS CONTRACT",JSON.stringify({root:meta.root,width:meta.width,chunkCount:meta.chunkCount,nCodes:meta.nCodes,nCategories:meta.nCategories,special:meta.special,units:meta.units.slice(0,4),heads:meta.heads.slice(0,3),catalogueCount:codes.length,catalogueSample:codes.slice(0,9),perRange,unitZero:perUnit[0],sumOthers:perUnit.slice(1).reduce((a,b)=>a+b,0),nonemptyUnits:perUnit.filter(x=>x>0).length}).slice(0,5000));
    // Inspect the public application's own reader as source text; never execute it.
    const html=(await fetchPublic(base+"/")).toString("utf8");
    const scripts=Array.from(html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi),m=>m[1]).map(p=>new URL(p,base)).filter(u=>u.origin===base&&/\.m?js$/.test(u.pathname)).slice(0,6);
    const texts=[html];
    for(const u of scripts)try{texts.push((await fetchPublic(u.href)).toString("utf8"));}catch{}
    for(const source of texts){
      for(const pattern of [/catalogo\.atlas/,/getUint16\(/,/getUint32\(/,/ATL1/,/chunkCount/,/\.width\b/]){
        const m=pattern.exec(source);if(m)console.info("DATAPOLIS ADMISSIONS SOURCE FORMAT",source.slice(Math.max(0,m.index-150),m.index+600).replace(/\s+/g," ").slice(0,750));
      }
    }
  },90000);
});
