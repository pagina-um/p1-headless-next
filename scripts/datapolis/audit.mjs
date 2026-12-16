import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
const root = new URL("../../", import.meta.url);
function parseRegistry(input){
 const section=input.match(/export\s+const\s+PROJECTOS\s*:\s*Projecto\[\]\s*=\s*\[([\s\S]*?)^\];/m);
 if(!section)throw Error("Registry format changed");
 const out=[];
 const literal=(block,key)=>block.match(new RegExp("^\\s*"+key+"\\s*:\\s*\"([^\"\\r\\n]+)\"\\s*,","m"))?.[1];
 for(const match of section[1].matchAll(/^\s{2}\{\s*\n([\s\S]*?)^\s{2}\},/gm)){
  const body=match[1],slug=literal(body,"slug"),title=literal(body,"title"),seccao=literal(body,"seccao"),routeBase=literal(body,"routeBase"),href=literal(body,"href");
  if(!slug||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!title||(!href&&!seccao&&!routeBase)||out.some(p=>p.slug===slug))throw Error("Invalid or duplicate registry entry");
  if(href&&!/^https:\/\/[^/?#]+(?:\/[^?#]*)?$/.test(href))throw Error("Unsupported registry href");
  const route=href??("https://paginaum.pt"+(routeBase??("/projectos"+(seccao?"/"+seccao:"")))+"/"+slug);
  out.push({slug,title,url:route});
 }
 if(!out.length||[...section[1].matchAll(/\bslug\s*:/g)].length!==out.length)throw Error("Registry parse incomplete");
 return out;
}

function lisbonDay(instant){
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Lisbon",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date(instant));
 const get=type=>parts.find(p=>p.type===type)?.value;
 return `${get("year")}-${get("month")}-${get("day")}`;
}

function previousDay(day){return new Date(Date.parse(day+"T12:00:00Z")-86400000).toISOString().slice(0,10);}
function closeDay(instant){
 const localHour=Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Lisbon",hour:"2-digit",hourCycle:"h23"}).format(new Date(instant)));
 const day=lisbonDay(instant);
 if(localHour===23)return day;
 if(localHour<5)return previousDay(day);
 throw Error("Closing run outside the 23:00–04:59 attribution window; inspect manually.");
}

function validInstant(x){return typeof x==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x.slice(0,10)+"T00:00:00Z").toISOString().slice(0,10)===x.slice(0,10);}

function validateManifest(m,slug,day,now,required=[]){
 const errors=[];
 if(!m||typeof m!=="object"||m.schemaVersion!==1||m.slug!==slug)return {state:"invalid-manifest",errors:["schema-or-slug"]};
 if(typeof m.version!=="string"||!/^[A-Za-z0-9._-]{1,128}$/.test(m.version))errors.push("version");
 if(typeof m.sha256!=="string"||!/^[a-f0-9]{64}$/.test(m.sha256))errors.push("sha256");
 if(!Number.isSafeInteger(m.recordCount)||m.recordCount<=0)errors.push("record-count");
 if(typeof m.dataCutoff!=="string"||!/^\d{4}-\d\d-\d\d$/.test(m.dataCutoff)||!Number.isFinite(Date.parse(m.dataCutoff))||new Date(m.dataCutoff).toISOString().slice(0,10)!==m.dataCutoff||m.dataCutoff>day)errors.push("cutoff");
 for(const k of ["sourceCheckedAt","publishedAt","validatedAt"])if(!validInstant(m[k])||Date.parse(m[k])>now)errors.push(k);
 if(m.validationPassed!==true)errors.push("validation");
 if(!["changed","unchanged"].includes(m.sourceResult))errors.push("source-result");
 if(!Array.isArray(m.sources)||!m.sources.length||m.sources.some(s=>!s||typeof s.id!=="string"||!s.id||!validInstant(s.checkedAt)||Date.parse(s.checkedAt)>now||!["ok","unavailable"].includes(s.status))||new Set(m.sources.map(s=>s.id)).size!==m.sources.length)errors.push("sources");
 if(errors.length)return {state:"invalid-manifest",errors};
 if(required.some(id=>!m.sources.some(s=>s.id===id)))return {state:"blocked-source",errors:["incomplete-source-list"]};
 if(m.sources.some(s=>s.status!=="ok"))return {state:"blocked-source",errors:[]};
 if(lisbonDay(m.sourceCheckedAt)!==day||m.sources.some(s=>lisbonDay(s.checkedAt)!==day))return {state:"stale-source-check",errors:[]};
 if(m.sources.some(s=>Date.parse(s.checkedAt)>Date.parse(m.sourceCheckedAt)))return {state:"invalid-manifest",errors:["source-order"]};
 if(lisbonDay(m.publishedAt)>day||Date.parse(m.publishedAt)<Date.parse(m.validatedAt))return {state:"publication-not-proven",errors:[]};
 if(m.sourceResult==="changed"&&(lisbonDay(m.publishedAt)!==day||Date.parse(m.validatedAt)<Date.parse(m.sourceCheckedAt)))return {state:"publication-not-proven",errors:[]};
 return {state:m.sourceResult==="changed"?"manifest-reports-published":"manifest-reports-unchanged",errors:[]};
}

function validateEditionEvidence(value,slug,now){
 const valid=value&&typeof value==="object"&&value.editionEvidenceVersion===1&&value.slug===slug&&
  typeof value.sha256==="string"&&/^[a-f0-9]{64}$/.test(value.sha256)&&value.version===value.sha256&&
  Number.isSafeInteger(value.recordCount)&&value.recordCount>=0&&
  typeof value.editionDate==="string"&&/^\d{4}-\d\d-\d\d$/.test(value.editionDate)&&
  Number.isFinite(Date.parse(value.editionDate))&&new Date(value.editionDate).toISOString().slice(0,10)===value.editionDate&&
  value.editionDate<=lisbonDay(now)&&value.sourceReview==="not-certified-by-this-endpoint";
 return valid?{state:"edition-evidence-observed",editionDate:value.editionDate,recordCount:value.recordCount,version:value.version}:{state:"invalid-edition-evidence"};
}

function corresponds(m,e,sha){
 return !!e && e.editionEvidenceVersion===1 && e.slug===m.slug &&
  e.version===m.version && e.recordCount===m.recordCount && e.sha256===m.sha256 &&
  e.editionDate===m.dataCutoff && sha===m.sha256;
}

async function verifyReceipt(m,config){
 const url=new URL(config.editionPayloadPath.replace("{version}",encodeURIComponent(m.version)),config.editionUrl);
 if(url.origin!==safeURL(config.editionUrl).origin) return "unsafe-url";
 const evidence=await probe(config.editionEvidenceUrl,true);
 if(!evidence.ok)return "edition-evidence-unreachable";
 const payload=await probe(url,"digest");
 if(!payload.ok)return "edition-payload-unreachable";
 if(!corresponds(m,evidence.value,payload.value))return "edition-mismatch";
 const repeat=await probe(config.manifestUrl,true);
 return repeat.ok&&JSON.stringify(m)===JSON.stringify(repeat.value)?"matched":"edition-changed-during-readback";
}

function selfTest(projects,inventory){
 let n=0;const eq=(a,b)=>{if(a!==b)throw Error("Self-test failed: "+a+" != "+b);n++;};
 const now=Date.parse("2026-07-14T22:59:00Z"),day="2026-07-14";
 const m={schemaVersion:1,slug:"example",version:"v1",sha256:"a".repeat(64),recordCount:10,dataCutoff:"2026-07-13",sourceCheckedAt:"2026-07-14T10:00:00Z",validatedAt:"2026-07-14T10:02:00Z",publishedAt:"2026-07-14T10:04:00Z",validationPassed:true,sourceResult:"changed",sources:[{id:"source",checkedAt:"2026-07-14T10:00:00Z",status:"ok"}]};
 const state=x=>validateManifest(x,"example",day,now).state;
 eq(lisbonDay("2026-07-14T23:00:00Z"),"2026-07-15");
 eq(lisbonDay("2026-12-14T23:00:00Z"),"2026-12-14");
 eq(state(m),"manifest-reports-published");
 const native={editionEvidenceVersion:1,slug:m.slug,sha256:m.sha256,version:m.version,recordCount:m.recordCount,editionDate:m.dataCutoff};
 eq(corresponds(m,native,m.sha256),true);
 eq(corresponds(m,native,"e".repeat(64)),false);
 for(const key of Object.keys(native))eq(corresponds(m,{...native,[key]:null},m.sha256),false);
 eq(state({...m,sourceCheckedAt:"2026-07-14T10:00:00.123456+00:00"}),"manifest-reports-published");
 eq(state({...m,sourceCheckedAt:"2026-07-14T10:00:00.1234567Z"}),"invalid-manifest");
 eq(state({...m,recordCount:0}),"invalid-manifest");
 eq(validateManifest(m,m.slug,day,now,["source","absent"]).state,"blocked-source");
 eq(validInstant("2026-02-31T02:00:00Z"),false);
 for(const config of Object.values(inventory.projects).filter(x=>x.manifestUrl)){
  eq(config.requiredSources?.length>0,true);
  eq(safeURL(config.editionEvidenceUrl).origin,safeURL(config.manifestUrl).origin);
  eq(safeURL(config.editionUrl).origin,safeURL(config.manifestUrl).origin);
  eq(typeof config.editionPayloadPath,"string");
 }
 eq(state({...m,sourceResult:"unchanged",publishedAt:"2026-07-13T10:00:00Z",validatedAt:"2026-07-13T09:00:00Z"}),"manifest-reports-unchanged");
 eq(state({...m,recordCount:-1}),"invalid-manifest");
 eq(state({...m,slug:"wrong"}),"invalid-manifest");
 eq(state({...m,validationPassed:false}),"invalid-manifest");
 eq(state({...m,sources:[{...m.sources[0],status:"unavailable"}]}),"blocked-source");
 eq(state({...m,publishedAt:"2026-07-13T10:00:00Z"}),"publication-not-proven");
 eq(state({...m,sourceCheckedAt:"2026-07-13T10:00:00Z"}),"stale-source-check");
 eq(validateManifest({...m,sourceResult:"unchanged",publishedAt:"2026-07-15T00:02:00Z"},"example",day,Date.parse("2026-07-15T01:00:00Z")).state,"publication-not-proven");
 eq(previousDay("2026-01-01"),"2025-12-31");
 eq(previousDay("2024-03-01"),"2024-02-29");
 eq(closeDay("2026-07-14T22:59:00Z"),"2026-07-14");
 eq(closeDay("2026-07-14T23:04:00Z"),"2026-07-14");
 eq(closeDay("2026-12-15T00:02:00Z"),"2026-12-14");
 eq(closeDay("2026-12-14T23:59:00Z"),"2026-12-14");
 eq(state({...m,sourceCheckedAt:"2026-07-14T09:00:00Z"}),"invalid-manifest");
 const evidence={editionEvidenceVersion:1,slug:"example",sha256:"b".repeat(64),version:"b".repeat(64),editionDate:"2026-07-13",recordCount:10,sourceReview:"not-certified-by-this-endpoint"};
 eq(validateEditionEvidence(evidence,"example",now).state,"edition-evidence-observed");
 eq(validateEditionEvidence({...evidence,editionDate:"2026-07-32"},"example",now).state,"invalid-edition-evidence");
 eq(validateEditionEvidence({...evidence,recordCount:-1},"example",now).state,"invalid-edition-evidence");
 eq(validateEditionEvidence({...evidence,version:"wrong"},"example",now).state,"invalid-edition-evidence");
 eq(validateEditionEvidence({...evidence,sourceReview:"verified"},"example",now).state,"invalid-edition-evidence");
 eq(validateEditionEvidence({...evidence,editionDate:"2026-07-15"},"example",now).state,"invalid-edition-evidence");
 eq(validateEditionEvidence(evidence,"wrong",now).state,"invalid-edition-evidence");
 eq(new Set(projects.map(p=>p.slug)).size,projects.length);
 eq(projects.every(p=>inventory.projects[p.slug]),true);
 eq(editorialOnly({slug:"corpus"},inventory.projects.corpus),true);
 eq(editorialOnly({slug:"atlas-dos-internamentos"},inventory.projects["atlas-dos-internamentos"]),false);
 eq(editorialOnly({slug:"other"},{migration:"independent-platform",closingScope:"editorial-link-only"}),false);
 eq(needsDailyProof({closingScope:"editorial-link-only",state:"independent-platform-link-unverified"}),false);
 eq(needsDailyProof({state:"missing-standard-manifest"}),true);
 eq(needsDailyProof({state:"manifest-reports-unchanged"}),false);
 eq(needsDailyProof({state:"edition-observed-source-unverified"}),true);
 return n;
}

// Read-only: no credentials, deployment, write endpoints or paid APIs.
// Never send a request to an unexpected host, IP literal, URL with credentials,
// query string, or redirect. A successful response proves reachability, not data integrity.
function safeURL(raw) {
 const u=new URL(raw);
 const allowed=u.hostname==="paginaum.pt"||u.hostname==="www.paginaum.pt"||u.hostname==="corpus.paginaum.pt"||u.hostname.endsWith(".pav-1969.chatgpt.site");
 if(!allowed||u.protocol!=="https:"||u.port||u.username||u.password||u.search||u.hash)throw Error("Unapproved URL");
 return u;
}
async function probe(url,json=false){
 let u;try{u=safeURL(url);}catch{return {ok:false,reason:"unsafe-url"};}
 for(let attempt=0;attempt<2;attempt++){
  try{
   const response=await fetch(u,{redirect:"manual",signal:AbortSignal.timeout(10000),headers:{"Accept":json?"application/json":"text/html","User-Agent":"DATAPOLIS-audit/1.0"}});
   if(!response.ok){await response.body?.cancel();if(attempt===0&&[429,500,502,503,504].includes(response.status)){await new Promise(r=>setTimeout(r,1500));continue;}return {ok:false,reason:"http-"+response.status};}
   if(!json){await response.body?.cancel();return {ok:true};}
   if(!response.headers.get("content-type")?.includes("json")){await response.body?.cancel();return {ok:false,reason:"not-json"};}
   const reader=response.body?.getReader();
   if(!reader)return {ok:false,reason:"empty"};
   let size=0;const chunks=[];
   const hash=json==="digest"?createHash("sha256"):null;
   try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>(hash?8*1024*1024:262144)){await reader.cancel();return {ok:false,reason:"oversize"};}if(hash)hash.update(value);else chunks.push(Buffer.from(value));}}
   finally{reader.releaseLock();}
   if(hash)return {ok:true,value:hash.digest("hex")};
   return {ok:true,value:JSON.parse(Buffer.concat(chunks).toString("utf8"))};
  }catch{if(attempt===0){await new Promise(r=>setTimeout(r,1500));continue;}return {ok:false,reason:"network-or-json-error"};}
 }
}
function editorialOnly(project,config){
 return project.slug==="corpus"&&config?.migration==="independent-platform"&&config?.closingScope==="editorial-link-only";
}
function needsDailyProof(row){
 return row.closingScope!=="editorial-link-only"&&!row.state.startsWith("manifest-reports-");
}
async function inspect(project,config,day){
 const out={slug:project.slug,url:project.url,migration:config?.migration??"unconfigured",source:config?.source??null};
 const route=await probe(project.url);out.route=route.ok?"reachable":route.reason;
 if(editorialOnly(project,config)){
  return {...out,closingScope:"editorial-link-only",state:route.ok?"independent-platform":"independent-platform-link-unverified"};
 }
 if(config?.editionUrl&&config.editionUrl!==project.url){const edition=await probe(config.editionUrl);out.edition=edition.ok?"reachable":edition.reason;}
 if(!config?.manifestUrl){
  out.state=config?"missing-standard-manifest":"new-project-unconfigured";
  if(config?.legacyManifest){const legacy=await probe(config.legacyManifest,true);out.legacyManifest=legacy.ok?"json-readable":legacy.reason;}
  if(config?.editionEvidenceUrl){
   const evidence=await probe(config.editionEvidenceUrl,true);
   out.editionEvidence=evidence.ok?validateEditionEvidence(evidence.value,project.slug,Date.now()):{state:"edition-evidence-unreachable",reason:evidence.reason};
   if(route.ok&&out.editionEvidence.state==="edition-evidence-observed")out.state="edition-observed-source-unverified";
  }
  return out;
 }
 const manifest=await probe(config.manifestUrl,true);
 if(!manifest.ok){out.state="manifest-unreachable";out.reason=manifest.reason;return out;}
 const result=validateManifest(manifest.value,project.slug,day,Date.now(),config.requiredSources);out.state=result.state;out.errors=result.errors;
 if(out.state.startsWith("manifest-reports-")){
  out.readback=await verifyReceipt(manifest.value,config);
  if(out.readback!=="matched"){out.state=out.readback;return out;}
  out.version=manifest.value.version;out.recordCount=manifest.value.recordCount;out.dataCutoff=manifest.value.dataCutoff;out.publishedAt=manifest.value.publishedAt;}
 if(!route.ok||out.edition&&out.edition!=="reachable"){out.reportedState=out.state;out.state="public-route-unverified";}
 return out;
}
async function main(){
 const registry=await readFile(new URL("src/projectos/registry.ts",root),"utf8");
 const inventory=JSON.parse(await readFile(new URL("scripts/datapolis/inventory.json",root),"utf8"));
 if(inventory.schemaVersion!==1||inventory.mode!=="read-only")throw Error("Invalid inventory");
 const projects=parseRegistry(registry);
 if(process.argv.includes("--self-test")){console.log("Passed "+selfTest(projects,inventory)+" checks; "+projects.length+" registry entries.");return;}
 const startedAt=Date.now();
 const args=process.argv.slice(2);
 if(args.some(a=>!["--previous-day","--close"].includes(a))||args.length>1)throw Error("Invalid audit arguments");
 const day=args.includes("--previous-day")?previousDay(lisbonDay(startedAt)):args.includes("--close")?closeDay(startedAt):lisbonDay(startedAt),rows=[];
 const now=startedAt;
 for(let i=0;i<projects.length;i+=4)rows.push(...await Promise.all(projects.slice(i,i+4).map(p=>inspect(p,inventory.projects[p.slug],day))));
 const counts={};for(const row of rows)counts[row.state]=(counts[row.state]??0)+1;
 const editorialOnlyCount=rows.filter(r=>r.closingScope==="editorial-link-only").length;
 const dailyScopeCount=rows.length-editorialOnlyCount;
 console.log(JSON.stringify({schemaVersion:1,auditOnly:true,day,startedAt:new Date(now).toISOString(),completedAt:new Date().toISOString(),dailyScopeCount,editorialOnlyCount,counts,rows,independentDataValidation:false},null,2));
 // A manifest is a declaration, not independent proof of the served dataset.
 if(rows.some(needsDailyProof))process.exitCode=2;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
