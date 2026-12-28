"use client";
import { useState } from "react";
import contornos from "../data/contornos.json";
type Total={count:number;amount:number};
export type Perfil=Total & {global:number;years:Record<string,Total>;buyers:Record<string,{name:string;count:number}>};
const paths: Record<string,string>=contornos;
const names=Object.keys(paths).sort((a,b)=>a.localeCompare(b,"pt"));
const format=new Intl.NumberFormat("pt-PT",{style:"currency",currency:"EUR"});
const euros=(v:number)=>format.format(v/100);
function cor(v:number){
  return !v?"#dee4e3":v<1000000?"#a5d6cb":v<5000000?"#64afa6":v<15000000?"#35827d":v<50000000?"#205963":"#0e3344";
}
export function MapaInteractivo({data,initial,catalog,edition,missing,unknown}:{
  data:Record<string,Perfil>;initial:string;catalog:string;edition:string;missing:number;unknown:string[]
}){
  const [name,setName]=useState(names.includes(initial)?initial:"Lisboa");
  const p=data[name];
  const ids=Object.keys(p.buyers);
  function link(keys=ids,year=""){
    const q=new URLSearchParams();
    for(const key of keys)q.append("adjudicante",key);
    if(year)q.set("ano",year);
    return catalog+"?"+q.toString();
  }
  function choose(n:string){
    setName(n);
    const u=new URL(window.location.href);
    u.searchParams.set("perfil",n);
    u.hash="mapa";
    window.history.replaceState(null,"",u);
  }
  return <section id="mapa" className="my-10 scroll-mt-24 border-y border-stone-300 py-6">
    <h2>Quanto se contratou no seu concelho?</h2>
    <p>Seleccione um dos 308 concelhos. O mapa agrupa os contratos pela sede identificada de quem adjudicou, incluindo câmaras, juntas e outras entidades. O local de execução pode ser diferente.</p>
    <div className="mt-5 grid items-start gap-6 md:grid-cols-[40%_1fr]">
      <div className="rounded-lg bg-[#f2f6f5] p-3">
        <svg viewBox="0 0 415 680" className="mx-auto block w-full max-w-[340px]" aria-label="Concelhos de Portugal">
          <text x="8" y="557" fontSize="13">AÇORES</text><text x="296" y="557" fontSize="13">MADEIRA</text>
          {names.map(n=><path key={n} role="button" aria-label={n} aria-pressed={name===n} className="cursor-pointer hover:fill-orange-400" onClick={()=>choose(n)} d={paths[n]} fillRule="evenodd" fill={name===n?"#da742a":cor(data[n].amount)} stroke={name===n?"#833d14":"white"} strokeWidth={name===n?1.6:0.8}><title>{n+" · "+euros(data[n].amount)}</title></path>)}
        </svg>
        <div className="flex items-center justify-center gap-2 text-xs">Menor <span className="h-2 w-24" style={{background:"linear-gradient(90deg,#a5d6cb,#0e3344)"}}/> Maior</div>
        <div className="mt-2 text-center text-xs">Cinzento · sem valor apurado<br/>Laranja · concelho seleccionado</div>
      </div>
      <div className="min-w-0">
        <label className="block text-sm font-bold">Concelho
          <select className="mt-1 block w-full rounded border border-stone-400 bg-white p-2" value={name} onChange={e=>choose(e.target.value)}>{names.map(n=><option key={n}>{n}</option>)}</select>
        </label>
        <div aria-live="polite">
          <h3 className="mt-5 text-2xl">{name}</h3>
          {!p.count?<p>Sem contratos com sede identificada neste concelho. Isto não significa ausência de despesa.</p>:<>
            <div className="text-sm">Valor documentado da quadra</div>
            <strong className="text-2xl tabular-nums text-[#175b56]">{euros(p.amount)}</strong>
            <p>{p.count} contratos · {ids.length} entidades adjudicantes</p>
            <table className="my-4 w-full text-right text-sm tabular-nums">
              <thead><tr><th className="text-left">Ano</th><th>Contratos</th><th>Quadra</th></tr></thead>
              <tbody>{Object.entries(p.years).reverse().map(([year,y])=><tr key={year} className="border-t border-stone-200"><td className="py-2 text-left">{year==="Sem data"?year:<a href={link(ids,year)}>{year}</a>}</td><td>{y.count}</td><td>{euros(y.amount)}</td></tr>)}</tbody>
            </table>
            <p className="text-sm">Valor global dos contratos · {euros(p.global)}</p>
            <a className="my-3 inline-block rounded bg-[#133746] px-4 py-3 font-bold !text-white" href={link()}>Ver todos os contratos de {name} →</a>
            <h4 className="mt-3 font-bold">Quem contratou?</h4>
            <div className="max-h-60 overflow-auto">{ids.sort((a,b)=>p.buyers[b].count-p.buyers[a].count).map(id=><div key={id} className="flex justify-between gap-3 border-b border-stone-200 py-2 text-sm"><a href={link([id])}>{p.buyers[id].name}</a><b>{p.buyers[id].count}</b></div>)}</div>
          </>}
        </div>
      </div>
    </div>
    <p className="mt-4 text-sm">Edição {edition}. Os anos referem-se à assinatura dos contratos abrangidos pelo levantamento desta quadra. O valor da quadra exclui apoios sociais e parcelas sem valor documentado. Uma adjudicação conjunta pode figurar em vários concelhos. {missing>0 && unknown.length>0 && <a href={link(unknown)}>{missing} contratos sem sede individualizada</a>}</p>
  </section>;
}
