import { fold, type Datum, type Entry, type Plan } from "./modelo";

const slug = "atlas-dos-internamentos";
const base = "https://atlas-dos-internamentos.pav-1969.chatgpt.site";
type Meta = { width:number; years:number[]; units:unknown[] };
type ReadJSON = <T>(slug:string,path:string,timeout?:number)=>Promise<T>;
type ReadBytes = (slug:string,path:string)=>Promise<Buffer>;

export const admissionEntries: Entry[] = [{
  project:slug,id:"episodios-anuais-directos",
  title:"Episódios de internamento por ano, todas as unidades do Atlas",
  kind:"series",unit:"episódios",live:"federado",
  terms:"internamentos hospitalizações episódios hospitalares SNS total nacional",
  allowed:["ultimo","minimo","maximo","comparar","diferenca","contar","listar"],
}];

export function admissionEntry(e:Entry){
  return e.project===slug&&(admissionEntries.some(a=>a.id===e.id)||(e.kind==="series"&&fold(e.title)==="internamentos em todas as unidades"));
}

// The first aggregate in ATL1 block zero is documented in radar/fontes.ts.
// Do not interpret undocumented diagnosis blocks or patient keys as episodes.
export function decodeAdmissionEpisodes(meta:Meta,block:Buffer):[string,number][] {
  if(!meta||!Number.isSafeInteger(meta.width)||meta.width<1||
      !Array.isArray(meta.years)||!meta.years.length||
      meta.years.some(y=>!Number.isSafeInteger(y)||y<1900||y>2100)||
      new Set(meta.years).size!==meta.years.length||
      !Array.isArray(meta.units)||!meta.units.length||
      block.length<20||block.toString("ascii",0,4)!=="ATL1"||
      block.readUInt32LE(4)!==0)throw Error("Invalid admissions aggregate");
  const n=block.readUInt32LE(8),offset=12+4*(meta.width+1),
        values=offset+2*(n+(n%2));
  if(!Number.isSafeInteger(values)||values+4*n>block.length)throw Error("Incomplete admissions block");
  const start=block.readUInt32LE(12),end=block.readUInt32LE(16);
  if(start>end||end>n)throw Error("Invalid admissions offsets");
  const national=meta.units.findIndex(u=>Array.isArray(u)&&typeof u[0]==="string"&&fold(u[0])==="todas as unidades");
  if(national<0||meta.units.filter(u=>Array.isArray(u)&&typeof u[0]==="string"&&fold(u[0])==="todas as unidades").length!==1)throw Error("National aggregate not identified");
  const total=new Map<number,number>(),seen=new Set<number>();
  for(let i=start;i<end;i++){
    const key=block.readUInt16LE(offset+2*i);
    if(key>=meta.years.length*meta.units.length)continue;
    if(seen.has(key))throw Error("Duplicate admissions cell");
    seen.add(key);
    // The source publishes the national aggregate AND individual units. Never sum both.
    if(Math.floor(key/meta.years.length)!==national)continue;
    const y=meta.years[key%meta.years.length];
    const v=block.readUInt32LE(values+4*i);
    if(!Number.isSafeInteger(v))throw Error("Invalid admissions total");
    total.set(y,v);
  }
  if(total.size!==meta.years.length)throw Error("Incomplete national admissions aggregate");
  return Array.from(total,([y,n]):[string,number]=>[String(y),n]).sort((a,b)=>a[0].localeCompare(b[0]));
}
export async function readAdmissions(e:Entry,p:Plan,read:ReadJSON,bytes:ReadBytes):Promise<Datum>{
  if(!admissionEntry(e)||!e.allowed?.includes(p.op)||p.filters.length)throw Error("Unsupported admissions query");
  const meta=await read<Meta>(slug,"/dados/indice.json");
  const rows=decodeAdmissionEpisodes(meta,await bytes(slug,"/dados/b0.atlas"));
  return {...e,rows,source:base+"/dados/b0.atlas",
    note:"Agregado anual público do Atlas dos Internamentos: episódios nas unidades publicadas, sem duplicar o total com as unidades individuais; não doentes distintos. Este leitor não selecciona diagnósticos ou hospitais. Os microdados reservados do CORPUS não são consultados."};
}
