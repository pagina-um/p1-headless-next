import type { Catalogue, Datum, Entry } from "./modelo";
type Reader = <T>(slug: string, path: string, timeout?: number) => Promise<T>;
const slug = "memoria-economica-portugal";
const safe = (s:string) => /^[A-Za-z0-9_-]{1,70}$/.test(s);
export function economicEntry(e:Entry) {
  return e.project===slug && e.kind==="series" && e.id.startsWith("bp-") && safe(e.id.slice(3));
}
export function priorityCatalogue(c:Catalogue):Catalogue {
  return {...c,entries:c.entries.map(e=>economicEntry(e)?{...e,live:"federado"}:e)};
}
export function numericRows(data:unknown):[string,number][] {
  if(!Array.isArray(data))throw Error("Invalid series");
  const rows:[string,number][]=[];
  const seen=new Set<string>();
  for(const r of data){
    if(!Array.isArray(r)||r.length<2)throw Error("Invalid observation");
    const t=String(r[0]);
    if(!/^\d{4}(?:-Q[1-4]|-\d\d(?:-\d\d)?)?$/.test(t)||seen.has(t))throw Error("Invalid period");
    seen.add(t);
    if(r[1]===null||r[2]==="n")continue;
    if(typeof r[1]!=="number"||!Number.isFinite(r[1]))throw Error("Invalid value");
    rows.push([t,r[1]]);
  }
  return rows.sort((a,b)=>a[0].localeCompare(b[0]));
}
export async function readEconomic(e:Entry,read:Reader):Promise<Datum>{
  if(!economicEntry(e))throw Error("Invalid indicator");
  const id=e.id.slice(3);
  const index=await read<Record<string,string>>(slug,"/dados/mapa-series.json");
  const g=Object.prototype.hasOwnProperty.call(index,id)?index[id]:undefined;
  const groups=typeof g==="string"?[g]:["editorial-4","editorial-6"];
  let series:{n:string;u:string;y:unknown}|undefined;
  for(const group of groups){
    if(!safe(group))throw Error("Invalid group");
    const book=await read<Record<string,{n:string;u:string;y:unknown}>>(slug,"/dados/grupo-"+group+".json");
    if(Object.prototype.hasOwnProperty.call(book,id)){
      if(series)throw Error("Duplicate series");
      series=book[id];
    }
  }
  if(!series||typeof series.u!=="string"||typeof series.n!=="string")throw Error("Missing series");
  if(e.unit&&e.unit.trim()!==series.u.trim())throw Error("Unit changed");
  return {...e,title:series.n,unit:series.u,rows:numericRows(series.y),
    source:"https://p1-memoria-economica-portugal.pav-1969.chatgpt.site/serie.html?id="+encodeURIComponent(id),
    note:"Série da edição pública consultada directamente. Valores ausentes não são zero."};
}
