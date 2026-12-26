import stories from "./dossiers.json";
import { inSection, type Entry, type Tag } from "./archive";

export const dossiers = stories as {id:Tag;title:string;lead:string;body:string[]}[];
export const groups = [
  { title:"Estado e dinheiro público", colour:"#863c30", ids:["contratos","municipios","hospitais","advogados","ocultos","bens"] },
  { title:"Sociedade e saúde", colour:"#164c5b", ids:["escolas","gloria","vacina","corpus","farma"] },
  { title:"Imprensa e Justiça", colour:"#423b59", ids:["tribunal","erc","media","poligrafo"] },
];
export function related(entries:Entry[],current:string) {
  return dossiers.filter(d=>d.id!==current).map(d=>({
    ...d,count:entries.filter(e=>inSection(e,d.id)).length,
  })).filter(d=>d.count).sort((a,b)=>b.count-a.count).slice(0,4);
}
