import { z } from "zod";
import { pathPattern } from "./model";
import selection from "./arquivo.json";

export const labels = {
  covid:"Covid-19", tribunais:"Tribunais administrativos", cada:"CADA",
  escolas:"Vendas nas escolas", contratos:"Contratação pública", bens:"Bens apreendidos",
  gloria:"Elevador da Glória", tribunal:"O PÁGINA UM no banco dos réus",
  vacina:"A fila da vacinação", erc:"Fiscalização da ERC", media:"Quem paga as notícias?",
  farma:"Indústria farmacêutica", corpus:"CORPUS", poligrafo:"Polígrafo",
  municipios:"Fornecedores das câmaras", hospitais:"Compras dos hospitais",
  advogados:"Avenças jurídicas", ocultos:"Contratos fora de vista"
};
export type Tag = keyof typeof labels;
export const tags = Object.keys(labels) as Tag[];
export const recordSchema = z.object({
  path:z.string().regex(pathPattern).max(600),
  title:z.string().trim().min(1).max(400),
  tags:z.array(z.enum(tags as [Tag,...Tag[]])).max(tags.length),
  edition:z.literal(2).optional(),
});
export type Entry = z.infer<typeof recordSchema>;
export const seed = selection as Entry[];
const original = new Set<Tag>(["covid","tribunais","cada"]);
export function combine(changes:Entry[]) {
  const map = new Map(seed.map(item=>[item.path,item]));
  for (const item of changes) {
    // Older edits only knew the first three tags. Honour explicit removals.
    const extra = !item.edition && item.tags.length
      ? (map.get(item.path)?.tags??[]).filter(t=>!original.has(t)) : [];
    map.set(item.path,{...item,tags:Array.from(new Set([...item.tags,...extra]))});
  }
  return Array.from(map.values()).sort((a,b)=>b.path.localeCompare(a.path));
}
export function normalize(value:string){
  return value.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
}
export function matches(item:Entry,query:string) {
  const words=normalize(item.title+" "+item.path+" "+item.tags.map(t=>labels[t]).join(" "));
  return normalize(query).split(" ").every(word=>words.includes(word));
}
export function stamp(item:Entry){
  return item.path.slice(1,11).split("/").reverse().join(".");
}
export function inSection(e:Entry,id:string) {
  return id==="todos" || (id==="acesso" ? e.tags.includes("cada")||e.tags.includes("tribunais") : e.tags.includes(id as Tag));
}
export function topicUrl(id:Tag){
  return id==="cada"||id==="tribunais"?"/memoria#"+id:"/memoria/"+id;
}
