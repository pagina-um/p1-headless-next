import { catalog, directory, indexed, seasonAmount, edition } from "../archive";
import { MapaInteractivo, type Perfil } from "./MapaInteractivo";
import contornos from "../data/contornos.json";

const sedes: Record<string,string> = {"e3f9d68c776d9":"Lisboa","e50c29e985606":"Lisboa","e6121e0d0e08d":"Lisboa","ebf022bb76fff":"Lisboa","b16089419":"Lisboa","e2598c07cecbb":"Lisboa","e48079d21aa78":"Lisboa","e519d49fcd813":"Lisboa","e95fb46dd2530":"Lisboa","ec312edc23bbc":"Lisboa","ed344c8347bdf":"Lisboa","ef007e91a5795":"Lisboa","b16103926":"Lisboa","b16102656":"Lisboa","b16089063":"Lisboa","b16134534":"Lisboa","b16141141":"Lisboa","e7f568cbd0e32":"Porto","ebdeca47f3881":"Porto","ec2fd9a0efc77":"Porto","b16103927":"Porto","b16135935":"Porto","e478a0d93855a":"Oeiras","ee7125cc4d5e3":"Oeiras","b16166468":"Oeiras","b16172692":"Oeiras","b16123188":"Torres Vedras","b16141942":"Torres Vedras","ed479cc61cbb5":"Cascais","b16133833":"Cascais","e9f840818787c":"Funchal","b16090854":"Beja","b16132658":"Setúbal","e63c70369148a":"Coimbra","b16133884":"Coimbra","e923fe88192a1":"Sintra","b16091969":"Vila Nova de Famalicão"};

export function MapaNatal({initial}:{initial:string}) {
  const perfis: Record<string,Perfil> = {};
  for(const name of Object.keys(contornos)) perfis[name]={count:0,amount:0,global:0,years:{},buyers:{}};
  const unknown = new Set<string>();
  let missing=0;
  for(const r of indexed) {
    const seen=new Set<string>();
    for(const id of r.parties.buyerIds){
      const towns=directory.profiles.get(id)?.municipalities || [];
      const name=sedes[id] || (towns.length===1 ? towns[0] : "");
      const p=perfis[name];
      if(!p) continue;
      const buyer=p.buyers[id] ??= {name:directory.names.get(id)||r.buyer,count:0};
      buyer.count++;
      if(seen.has(name)) continue;
      seen.add(name);
      const amount=seasonAmount(r)??0;
      const y=p.years[r.signed?.slice(0,4)||"Sem data"] ??= {count:0,amount:0};
      y.amount+=amount;
      y.count++;
      p.count++;
      p.amount+=amount;
      p.global+=r.amount??0;
    }
    if(!seen.size){missing++;for(const id of r.parties.buyerIds) unknown.add(id)}
  }
  return <MapaInteractivo initial={initial} data={perfis} catalog={catalog} edition={edition} missing={missing} unknown={Array.from(unknown)} />;
}
