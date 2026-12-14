import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Source: official APIBase2V2 REST documentation. Candidate collection only.
function parseMoney(x) {
 if(x===null||x===undefined||x===""||x==="NULL")return null;
 const s=typeof x==="number"?String(x):typeof x==="string"?x.trim():"";
 if(!/^\d+(?:[.,]\d{1,2})?$/.test(s))throw Error("Invalid or ambiguous monetary amount");
 const [units,fraction=""]=s.replace(",",".").split(".");
 const cents=Number(units)*100+Number(fraction.padEnd(2,"0"));
 if(!Number.isSafeInteger(cents))throw Error("Amount outside safe range");
 return cents;
}

function parseDate(x){
 if(x===null||x===undefined||x===""||x==="NULL")return null;
 if(typeof x!=="string")throw Error("Invalid date");
 const s=x.trim(),pt=s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
 const ymd=pt?`${pt[3]}-${pt[2]}-${pt[1]}`:s;
 if(!/^\d{4}-\d\d-\d\d$/.test(ymd)||!Number.isFinite(Date.parse(ymd))||new Date(ymd).toISOString().slice(0,10)!==ymd)throw Error("Invalid calendar date");
 return ymd;
}

function numericId(x){
 if((typeof x!=="string"&&typeof x!=="number")||!/^\d{1,20}$/.test(String(x))||typeof x==="number"&&!Number.isSafeInteger(x))throw Error("Invalid BASE identifier");
 return String(x);
}

function parties(x){
 if(!Array.isArray(x))throw Error("Unexpected V2 party structure");
 return x.map(p=>{
  if(!p||typeof p!=="object"||typeof p.descEntContrato!=="string"||!p.descEntContrato.trim())throw Error("Invalid V2 party");
  return {name:p.descEntContrato.trim(),taxId:p.nifEntContrato==null?null:String(p.nifEntContrato),country:p.codPaisEntContrato??null};
 });
}

function normalizeContract(row){
 if(!row||typeof row!=="object"||Array.isArray(row))throw Error("Invalid contract record");
 const id=numericId(row.idContrato);
 if(!Array.isArray(row.cpv)||!Array.isArray(row.localExecucao))throw Error("Unexpected V2 CPV or location structure");
 const cpv=row.cpv.map(c=>{
  if(!c||typeof c!=="object"||!(/^\d{8}(?:-\d)?$/.test(String(c.cpvID))))throw Error("Invalid V2 CPV");
  return {code:String(c.cpvID),description:c.cpvdescricao??null,amountCents:parseMoney(c.cpvValor),role:c.CPVObjeto??null};
 });
 if(row.localExecucao.some(x=>typeof x!=="string"))throw Error("Invalid execution location");
 return {id,notice:row.nAnuncio??null,procedureId:row.idprocedimento??null,procedure:row.tipoprocedimento??null,subject:row.objectoContrato??null,description:row.descContrato??null,buyers:parties(row.adjudicante),suppliers:parties(row.adjudicatarios),published:parseDate(row.dataPublicacao),signed:parseDate(row.dataCelebracaoContrato),contractAmountCents:parseMoney(row.precoContratual),baseAmountCents:parseMoney(row.precoBaseProcedimento),effectiveAmountCents:parseMoney(row.PrecoTotalEfetivo),cpv,executionLocations:row.localExecucao,state:row.estadoContrato??null,source:`https://www.base.gov.pt/Base4/pt/detalhe/?type=contratos&id=${id}`};
}

function unwrapContracts(payload){
 if(payload===null||typeof payload!=="object")throw Error("Unexpected BASE response; check authorization or response format");
 const records=Array.isArray(payload)?payload:Object.hasOwn(payload,"idContrato")?[payload]:null;
 if(!records)throw Error("Unexpected BASE response envelope; verify against live V2 documentation");
 const seen=new Set(),out=[];
 for(const raw of records){
  const record=normalizeContract(raw);
  if(seen.has(record.id))throw Error("Duplicate contract identifier in response");
  seen.add(record.id);out.push(record);
 }
 return out;
}

function natalCandidate(record){
 const text=[record.subject,record.description].filter(v=>typeof v==="string").join(" ").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
 return /\b(?:natal|natalici[oa]s?|passagem\s+d[eo]\s+ano|fim\s+d[eo]\s+ano|reveillon|ano\s+novo)\b/u.test(text);
}

function selfTest(){
 const row={idContrato:"12345",nAnuncio:"123/2026",idprocedimento:"123",tipoprocedimento:"Concurso público",objectoContrato:"Iluminação de Natal",descContrato:"Passagem de Ano",adjudicante:[{nifEntContrato:"501501501",descEntContrato:"Entidade de teste",codPaisEntContrato:"PRT"}],adjudicatarios:[{nifEntContrato:"500500500",descEntContrato:"Fornecedor A"},{nifEntContrato:"500500501",descEntContrato:"Fornecedor B"}],dataPublicacao:"12/12/2026",dataCelebracaoContrato:"2026-12-01",precoContratual:"105000.00",precoBaseProcedimento:"110000,00",PrecoTotalEfetivo:null,cpv:[{cpvID:"79952100-3",cpvdescricao:"Serviços",cpvValor:105000,CPVObjeto:"Principal"}],localExecucao:["Portugal, Coimbra, Coimbra"],estadoContrato:""};
 let n=0;
 const eq=(x,y)=>{if(x!==y)throw Error("BASE V2 self-test failed");n++;};
 const fails=fn=>{let failed=false;try{fn();}catch{failed=true;}eq(failed,true);};
 const r=normalizeContract(row);
 eq(r.id,"12345");eq(r.published,"2026-12-12");eq(r.signed,"2026-12-01");eq(r.contractAmountCents,10500000);eq(r.baseAmountCents,11000000);eq(r.effectiveAmountCents,null);eq(r.suppliers.length,2);eq(r.cpv[0].code,"79952100-3");eq(natalCandidate(r),true);
 eq(natalCandidate({...r,subject:"Natalidade",description:"Aquisição de serviços"}),false);
 eq(parseMoney("0,00"),0);eq(parseMoney(""),null);eq(parseMoney("12.3"),1230);eq(parseDate("29/02/2024"),"2024-02-29");
 fails(()=>parseMoney("1.234"));fails(()=>parseMoney("-1"));fails(()=>parseDate("31/02/2026"));fails(()=>unwrapContracts("Invalid Token"));fails(()=>unwrapContracts({message:"Invalid Token"}));fails(()=>unwrapContracts([row,row]));fails(()=>normalizeContract({...row,adjudicante:["old V1 string"]}));
 eq(unwrapContracts([row]).length,1);eq(unwrapContracts(row).length,1);eq(unwrapContracts([]).length,0);
 return n;
}

const API="https://www.base.gov.pt/APIBase2V2/";
const ALLOWED={
 GetInfoContrato:["idContrato","IdProcedimento","nifEntidade","nAnuncio","numAcordoQuadro","numDias","Ano"],
 GetInfoAnuncio:["nAnuncio","nifEntidade","IdIncm","numDias","CPV","Ano","IDAnuncio"],
 GetInfoModContrat:["idContrato","Ano"],
 GetInfoEntidades:["nifEntidade"],
};
async function getBase(endpoint,params){
 if(!Object.hasOwn(ALLOWED,endpoint)||!params||!Object.keys(params).length)throw Error("Unsupported API request");
 if(process.env.BASE_V2_TERMS_ACCEPTED!=="1")throw Error("Operator must review and accept the IMPIC V2 terms before live use");
 const token=process.env.BASE_API_TOKEN;
 if(!token||!token.trim()||/[\r\n]/.test(token))throw Error("BASE_API_TOKEN not configured");
 const url=new URL(endpoint,API);
 for(const [key,value] of Object.entries(params)){
  if(!ALLOWED[endpoint].includes(key)||value==null||!String(value).trim())throw Error("Unsupported query parameter");
  if(key==="numDias"&&(!/^\d+$/.test(String(value))||Number(value)<1||Number(value)>90))throw Error("numDias outside 1–90");
  url.searchParams.set(key,String(value));
 }
 // Never send the credential to another origin or put it in a query or logs.
 const response=await fetch(url,{headers:{"_AcessToken":token,"Accept":"application/json"},redirect:"error",signal:AbortSignal.timeout(60000)}).catch(()=>{throw Error("BASE V2 network failure");});
 if(!response.ok){await response.body?.cancel();throw Error("BASE V2 HTTP "+response.status+"; no data changed");}
 if(!response.headers.get("content-type")?.toLowerCase().includes("json")){await response.body?.cancel();throw Error("BASE V2 did not return JSON; no data changed");}
 const reader=response.body?.getReader();
 if(!reader)throw Error("Empty BASE V2 response");
 let size=0;const chunks=[];
 try{
  while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>64*1024*1024){await reader.cancel();throw Error("Response exceeds the bounded collection size");}chunks.push(Buffer.from(value));}
 }finally{reader.releaseLock();}
 try{return JSON.parse(Buffer.concat(chunks).toString("utf8"));}catch{throw Error("Invalid BASE V2 JSON");}
}
async function main(){
 const args=process.argv.slice(2);
 if(args.length===1&&args[0]==="--self-test"){console.log("BASE V2: "+selfTest()+" tests passed.");return;}
 if(args.length!==2||!["--id","--days"].includes(args[0]))throw Error("Usage: node scripts/datapolis/base-v2.mjs --self-test | --id CONTRACT_ID | --days N");
 const params=args[0]==="--id"?{idContrato:numericId(args[1])}:{numDias:args[1]};
 const raw=await getBase("GetInfoContrato",params);
 const records=unwrapContracts(raw);
 if(args[0]==="--id"&&(records.length!==1||records[0].id!==params.idContrato))throw Error("Contract identity not confirmed");
 const candidates=records.filter(natalCandidate);
 // No public output or repository writes. An empty set is not proof of no news.
 const dir=await mkdtemp(join(tmpdir(),"datapolis-base-v2-"));
 const file=join(dir,"review.json");
 await writeFile(file,JSON.stringify({schemaVersion:1,source:"IMPIC APIBase2V2",retrievedAt:new Date().toISOString(),query:params,status:"editorial-reconciliation-required",total:records.length,candidates},null,2)+"\n",{mode:0o600,flag:"wx"});
 console.log("BASE V2 contracts read:",records.length,"| Christmas candidates:",candidates.length,"| private local review file:",file);
 console.log("No data published. Reconcile existing identifiers and revisions before any import.");
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
