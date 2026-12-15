import { completeDailyPeriod, dailyMortalityPlan, decodeMortality, decodePublicRows, withLiveEntries } from "./live";
import { fold, type Catalogue } from "./modelo";

const catalogue: Catalogue = { edition: "test", date: "2026-12-15", projects: [
  {slug: "atlas-da-mortalidade", title: "Atlas da Mortalidade", href: "/atlas"},
], entries: [
  {project: "atlas-da-mortalidade", id: "old-daily", title: "Óbitos diários em Portugal", kind: "series", unit: "óbitos", first: "2025-11-01"},
]};
const dates = Array.from({length: 365}, (_, i) => new Date(Date.UTC(2021, 0, i+1)).toISOString().slice(0, 10));
const payload = (ds: string[], values: (number|null)[]) => ({daily: {dates: ds, series: [{id:"pt",values}]}});
test("routes both reported questions to the full national daily dataset", () => {
  const c = withLiveEntries(catalogue);
  for (const q of ["Qual foi o dia com mais mortes em 2021?", "Qual foi o dia com mais mortes em 2021 em Portugal por todas as idades?"]) {
    expect(dailyMortalityPlan(c,fold(q),"2021","2021")).toMatchObject({project:"atlas-da-mortalidade",id:"old-daily",op:"maximo",from:"2021",to:"2021",filters:[]});
  }
  expect(c.entries[0].first).toBeUndefined();
});
test("does not interpret restricted populations as the national total", () => {
  const c = withLiveEntries(catalogue);
  for (const q of ["Qual foi o dia com mais mortes em Lisboa em 2021?", "Qual foi o dia com mais mortes por covid em 2021?", "Qual foi o dia com mais mortes de pessoas com 80 anos em 2021?"]) {
    expect(dailyMortalityPlan(c,fold(q),"2021","2021")).toBeUndefined();
  }
});
test("reads every daily record, including historical records outside the radar window", () => {
  const historical = ["2020-12-31", ...dates];
  const recent = Array.from({length: 400}, (_, i) => new Date(Date.UTC(2022,0,i+1)).toISOString().slice(0,10));
  const all = [...historical,...recent];
  const values = all.map(d => d === "2021-01-15" ? 987 : 100);
  const rows = decodeMortality(payload(all, values)).filter(([d]) => d.startsWith("2021"));
  expect(completeDailyPeriod(rows,"2021","2021")).toBe(true);
  expect(rows.reduce((a,b) => a[1] > b[1] ? a : b)).toEqual(["2021-01-15",987]);
});
test("rejects incomplete years, invalid dates, duplicates, and mismatched columns", () => {
  const rows = decodeMortality(payload(dates, dates.map((_,i) => i===20 ? null : 100)));
  expect(completeDailyPeriod(rows,"2021","2021")).toBe(false);
  expect(completeDailyPeriod(rows.slice(30),"2021","2021")).toBe(false);
  expect(() => decodeMortality(payload(["2021-02-29"],[100]))).toThrow();
  expect(() => decodeMortality(payload(["2021-01-01","2021-01-01"],[100,200]))).toThrow();
  expect(() => decodeMortality(payload(dates,[100]))).toThrow();
});
test("keeps all public property records and missing amounts", () => {
  expect(decodePublicRows("patrimonio",{records:[{year:2021,recipient:"A",donor:"B",purpose:"C",cents:10000},{year:2022,recipient:"D",cents:null}]})).toEqual([["A","2021","B","C",100],["D","2022",null,null,null]]);
});


import { parseManifest } from "./federados";

const manifestFixture = {
  version: 1,
  datasets: [{
    id: "observacoes", title: "Observações publicadas", note: "Dados de teste",
    columns: [["Ano", "date", ""], ["Valor", "number", "€"]],
    operations: ["somar"], additive: [1],
    partitions: [{path:"/dados/datapolis/2021.json",from:"2021",to:"2021"}],
  }],
};
test("accepts a versioned public dataset with explicit schema and allowed operations", () => {
  const [a] = parseManifest("atlas-da-mortalidade", manifestFixture);
  expect(a.entry).toMatchObject({id:"publico-observacoes",live:"federado",allowed:["somar"],additive:[1]});
});
test("rejects foreign paths, traversal, unknown operations, and nonnumeric sums", () => {
  const d=manifestFixture.datasets[0];
  for (const path of ["https://example.com/data.json","/dados/datapolis/../private.json","/api/admin.json"]) {
    expect(()=>parseManifest("atlas-da-mortalidade",{version:1,datasets:[{...d,partitions:[{path}]}]})).toThrow();
  }
  expect(()=>parseManifest("atlas-da-mortalidade",{version:1,datasets:[{...d,operations:["delete"]}]})).toThrow();
  expect(()=>parseManifest("atlas-da-mortalidade",{version:1,datasets:[{...d,additive:[0]}]})).toThrow();
});


import { numericRows, readEconomic, priorityCatalogue, discoverEconomic } from "./prioritarios";
import { statisticalEntries, readStatistics } from "./estatistica";
import { admissionEntries, decodeAdmissionEpisodes, readAdmissions } from "./internamentos";
import type { Plan } from "./modelo";

const priorityPlan: Plan = {project:"",id:"",other:"",otherProject:"",op:"ultimo",column:2,from:"2021",to:"2021",filters:[]};

test("reads historical priority observations without replacing missing values by zero",()=>{
  expect(numericRows([[2024,0],[1990,12],[2000,null],[2001,99,"n"]])).toEqual([["1990",12],["2024",0]]);
  expect(()=>numericRows([[2021,10],[2021,20]])).toThrow();
});
test("reads the economic series from its original group",async()=>{
  const entry={project:"memoria-economica-portugal",id:"bp-1234",title:"Série",kind:"series" as const,unit:"€"};
  const e=priorityCatalogue({edition:"test",date:"2026-12-15",projects:[],entries:[entry]}).entries[0];
  expect(e.live).toBe("federado");
  const calls:string[]=[];
  const data=await readEconomic(e,async <T>(_slug:string,path:string)=>{
    calls.push(path);
    if(path==="/dados/mapa-series.json")return {"1234":"grupo"} as T;
    if(path==="/dados/grupo-grupo.json")return {"1234":{n:"Série",u:"€",y:[[1990,11],[2025,99]]}} as T;
    throw Error("Unexpected path");
  });
  expect(calls).toEqual(["/dados/mapa-series.json","/dados/grupo-grupo.json"]);
  expect(data.rows).toEqual([["1990",11],["2025",99]]);
});
test("reads an old INE variant and rejects ambiguous aggregates",async()=>{
  const [entry]=statisticalEntries([{id:"ine-123",b:"02",n:"Indicador",u:"pessoas",k:"S",q:"Anual"}]);
  const read=async <T>(_slug:string,path:string)=>{
    const files:Record<string,unknown>={
      "/dados/v-02.json":{},
      "/dados/var-ine-123.json":[{id:"a",n:"Portugal",b:0},{id:"b",n:"Lisboa",b:1}],
      "/dados/val-ine-123-0.json":{a:{rows:[["1980",10],["2021",20]]}},
      "/dados/val-ine-123-1.json":{b:{rows:[["1980",3],["2021",5]]}},
    };
    if(!Object.prototype.hasOwnProperty.call(files,path))throw Error("Unexpected path");
    return files[path] as T;
  };
  const data=await readStatistics(entry,{...priorityPlan,filters:[{column:0,value:"Portugal"}]},read);
  expect(data.rows).toEqual([["Portugal","1980",10],["Portugal","2021",20]]);
  await expect(readStatistics(entry,priorityPlan,read)).rejects.toThrow();
});
test("decodes hospital episode aggregates separately from patient keys",async()=>{
  const meta={width:1,years:[2020,2021],units:[["Todas as unidades","Todas as unidades"],["A","A"]]};
  const b=Buffer.alloc(52);
  b.write("ATL1",0,"ascii");b.writeUInt32LE(0,4);b.writeUInt32LE(5,8);
  b.writeUInt32LE(0,12);b.writeUInt32LE(5,16);
  [0,1,2,3,4].forEach((key,i)=>b.writeUInt16LE(key,20+2*i));
  [10,20,30,40,999].forEach((n,i)=>b.writeUInt32LE(n,32+4*i));
  expect(decodeAdmissionEpisodes(meta,b)).toEqual([["2020",10],["2021",20]]);
  const r=await readAdmissions(admissionEntries[0],priorityPlan,async <T>()=>meta as T,async()=>b);
  expect(r.rows).toEqual([["2020",10],["2021",20]]);
  await expect(readAdmissions(admissionEntries[0],{...priorityPlan,filters:[{column:0,value:"A"}]},async <T>()=>meta as T,async()=>b)).rejects.toThrow();
  expect(()=>decodeAdmissionEpisodes(meta,b.subarray(0,40))).toThrow();
  expect(()=>decodeAdmissionEpisodes({...meta,units:[["X","X"],["A","A"]]},b)).toThrow();
});


// The release preview must prove that the *public* files can actually be read.
// This does not certify complete coverage and never reads CORPUS.
import { readFederated } from "./federados";
import { readLiveDatum } from "./live";
import { createHash } from "node:crypto";

const requirePublicSources =
  process.env.DATAPOLIS_PUBLIC_SOURCE_SMOKE === "1" ||
  (process.env.VERCEL_ENV === "preview" &&
   ["fix/datapolis-consulta-dados-brutos", "fix/datapolis-perguntas-fontes","fix/datapolis-imigracao-arquivos","fix/datapolis-educacao-saude","fix/datapolis-urgencias-fontes","fix/datapolis-classes-arquivo"].includes(process.env.VERCEL_GIT_COMMIT_REF ?? ""));
const publicSmoke = requirePublicSources ? describe : describe.skip;
publicSmoke("public source checks for release review",()=>{
  const origins:Record<string,string> = {
    "memoria-estatistica-portugal":"https://p1-memoria-estatistica-portugal.pav-1969.chatgpt.site",
    "memoria-economica-portugal":"https://p1-memoria-economica-portugal.pav-1969.chatgpt.site",
    "atlas-dos-internamentos":"https://atlas-dos-internamentos.pav-1969.chatgpt.site",
  };
  async function get<T>(slug:string,path:string):Promise<T>{
    if(!Object.prototype.hasOwnProperty.call(origins,slug)||!/^\/dados\/[A-Za-z0-9._-]+\.json$/.test(path))throw Error("Invalid public source");
    const res=await fetch(origins[slug]+path,{redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});
    if(!res.ok||!res.body)throw Error(slug+" "+path+" HTTP "+res.status);
    const reader=res.body.getReader(), chunks:Uint8Array[]=[];
    let size=0;
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.length;
      if(size>24000000){await reader.cancel();throw Error("Public source too large");}
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString("utf8")) as T;
  }
  function report(label:string,rows:unknown[]){
    const sha=createHash("sha256").update(JSON.stringify(rows)).digest("hex");
    console.info("DATAPOLIS PUBLIC-SOURCE CHECK",label,JSON.stringify({rows:rows.length,sha256:sha}));
  }
  test("real mortality source covers all 365 days of 2021",async()=>{
    const entry=withLiveEntries(catalogue).entries.find(e=>e.live==="mortalidade")!;
    const data=await readLiveDatum(entry);
    const rows=data.rows.filter(r=>typeof r[0]==="string"&&r[0].startsWith("2021")) as [string,number][];
    expect(completeDailyPeriod(rows,"2021","2021")).toBe(true);
    expect(rows.length).toBe(365);
    const maximum=Math.max(...rows.map(r=>r[1]));
    expect(maximum).toBeGreaterThan(0);
    report("mortality 2021",rows);
    console.info("DATAPOLIS PUBLIC-SOURCE MAXIMUM",maximum,rows.filter(r=>r[1]===maximum).map(r=>r[0]).join(","));
  },30000);
  test("real economic catalogue resolves a historical source series",async()=>{
    const slug="memoria-economica-portugal";
    const map=await get<Record<string,string>>(slug,"/dados/mapa-series.json");
    const id=Object.keys(map).filter(k=>/^[0-9]+$/.test(k)).sort()[0];
    expect(id).toBeTruthy();
    const group=map[id];
    expect(group).toMatch(/^[A-Za-z0-9_-]+$/);
    const book=await get<Record<string,{n:string;u:string;y:[string|number,number|null,string?][]}>>(slug,"/dados/grupo-"+group+".json");
    const series=book[id];
    const e={project:slug,id:"bp-"+id,title:series.n,unit:series.u,kind:"series" as const,live:"federado" as const};
    const data=await readFederated(e,{...priorityPlan,project:slug,id:e.id});
    const expected=series.y.filter(r=>typeof r[1]==="number"&&r[2]!=="n").map(r=>[String(r[0]),r[1]]).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
    expect(expected.length).toBeGreaterThan(0);
    expect(data.rows).toEqual(expected);
    report("economic "+id,data.rows);
  },65000);
  test("real statistical index resolves at least one original series",async()=>{
    const slug="memoria-estatistica-portugal";
    const entries=statisticalEntries(await get<unknown>(slug,"/dados/indice.json"));
    expect(entries.length).toBeGreaterThan(0);
    const candidate=entries.find(e=>/Anual/.test(e.title)&&!/stat-\d{2}-ine-/.test(e.id))??entries.find(e=>!/stat-\d{2}-ine-/.test(e.id));
    if(!candidate)throw Error("No non-variant series available for this check");
    const [,block,id]=candidate.id.match(/^stat-(\d{2})-(.+)$/)!;
    const book=await get<Record<string,[string|number,number|null,string?][]>>(slug,"/dados/v-"+block+".json");
    const expected=book[id].filter(r=>typeof r[1]==="number"&&r[2]!=="n").map(r=>["Série publicada",String(r[0]),r[1]]).sort((a,b)=>String(a[1]).localeCompare(String(b[1])));
    const data=await readFederated(candidate,{...priorityPlan,project:slug,id:candidate.id,op:"listar",from:"",to:""});
    expect(expected.length).toBeGreaterThan(0);
    expect(data.rows).toEqual(expected);
    report("statistical "+id,data.rows);
  },65000);
  test("real national admissions block returns all published years",async()=>{
    const slug="atlas-dos-internamentos";
    const meta=await get<{years:number[]}>(slug,"/dados/indice.json");
    const e=admissionEntries[0];
    const data=await readFederated(e,{...priorityPlan,project:slug,id:e.id,op:"listar",from:"",to:""});
    expect(data.rows.map(r=>r[0])).toEqual(meta.years.map(String).sort());
    expect(data.rows.every(r=>typeof r[1]==="number"&&r[1]>0)).toBe(true);
    report("national hospital episodes",data.rows);
  },50000);
});

test("discovers new economic indicators absent from the bundled edition",async()=>{
  const c:Catalogue={edition:"economic-new-fixture",date:"2026-12-15",projects:[],entries:[{project:"memoria-economica-portugal",id:"bp-100",title:"Existing",kind:"series"}]};
  const rows=await discoverEconomic(c,async <T>(_slug:string,p:string)=>{
    if(p==="/dados/mapa-series.json")return {"100":"old","200":"new"} as T;
    if(p==="/dados/grupo-new.json")return {"200":{n:"New indicator",u:"€",y:[[2025,12]]}} as T;
    throw Error("Unexpected request");
  });
  expect(rows).toEqual([expect.objectContaining({id:"bp-200",title:"New indicator",unit:"€",live:"federado"})]);
});
