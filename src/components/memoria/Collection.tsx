"use client";
import {useEffect,useState} from "react";
import {matches,stamp,labels,inSection,topicUrl,type Entry} from "@/memoria/archive";

import {dossiers, groups} from "@/memoria/dossiers";

const sections = [
  {id:"covid", name:"A pandemia", label:"Covid-19", colour:"#164c5b", intro:"Dos primeiros boletins da DGS aos registos dos hospitais, o que se soube sobre a pandemia, as vacinas e as decisões do Governo."},
  {id:"acesso", name:"O direito de saber", label:"Acesso aos documentos", colour:"#863c30", intro:"As queixas do PÁGINA UM à Comissão de Acesso aos Documentos Administrativos e os processos que o jornal levou aos tribunais administrativos."}
];

export function Collection({entries,photos,leads,current}:{current?:string;entries:Entry[];photos:Record<string,string>;leads:string[]}) {
  const [section,choose]=useState("todos");
  const [query,search]=useState("");
  const [year,changeYear]=useState("");
  const [oldest,sort]=useState(false);
  const [size,more]=useState(12);
  function open(id:string){
    choose(id);search("");changeYear("");more(12);
  }
  useEffect(()=>{
    function sync(){
      const id=window.location.hash.slice(1);
      if (!current) open(["covid","acesso","cada","tribunais"].includes(id)?id:"todos");
    }
    sync();
    const hash=window.location.hash;
    if(hash)document.getElementById(hash==="#dossiers"?"dossiers":"indice-memoria")?.scrollIntoView();
    window.addEventListener("hashchange",sync);
    return ()=>window.removeEventListener("hashchange",sync);
  },[current]);
  function go(id:string){
    if(!current)window.location.hash=id;
    open(id);
    document.getElementById("indice-memoria")?.scrollIntoView({block:"start"});
  }
  const filtered=entries.filter(e=>inSection(e,section)&&matches(e,query));
  const years=Array.from(new Set(filtered.map(e=>e.path.slice(1,5)))).sort();
  const list=filtered.filter(e=>!year||e.path.slice(1,5)===year);
  if(oldest)list.reverse();
  const options=[["todos","Todos"],["covid","Covid-19"],["acesso","Direito de acesso"],["tribunais","Tribunais administrativos"],["cada","CADA"]];
  const chip="rounded-sm px-3 py-2 text-sm font-semibold border ";
  return <section className="mx-auto max-w-7xl px-4 pb-12 text-stone-900">
    {!current&&<div id="dossiers" className="scroll-mt-24">
    <div className="border-t border-stone-900 pt-3 flex items-center justify-between uppercase tracking-widest text-xs font-bold">
      <span>Arquivo temático</span><span>{entries.length} artigos</span>
    </div>
    <nav aria-label="Dossiers temáticos" className="grid gap-5 lg:grid-cols-3 my-6">
      {groups.map(g=><div key={g.title} className="bg-white border-t-4 p-5 min-w-0" style={{borderColor:g.colour}}>
        <h2 style={{color:g.colour}} className="text-xs font-bold uppercase tracking-widest mb-3">{g.title}</h2>
        {g.ids.map(id=>{
          const item=dossiers.find(d=>d.id===id);
          const count=entries.filter(e=>inSection(e,id)).length;
          if(!item||!count)return null;
          return <a key={id} href={"/memoria/"+id} className="py-3 border-t border-stone-200 flex gap-3 justify-between items-baseline hover:underline">
            <span className="font-serif font-bold text-lg">{item.title}</span>
            <span className="text-sm whitespace-nowrap tabular-nums" style={{color:g.colour}}>{count} ↗</span>
          </a>
        })}
      </div>)}
    </nav>
    <div className="mt-5 grid gap-5 md:grid-cols-2">
      {sections.map((s,i)=>{
        const group=entries.filter(e=>inSection(e,s.id));
        const lead=group.find(e=>e.path===leads[i]);
        if(!lead)return null;
        return <article key={s.id} style={{backgroundColor:s.colour}} className="text-white flex flex-col overflow-hidden">
          <div className="p-5 md:p-8 flex-1">
            <div className="flex items-center justify-between text-xs uppercase tracking-widest font-semibold">
              <span>0{i+1} &nbsp; / &nbsp; {s.label}</span><span>{group.length} artigos</span>
            </div>
            <h2 className="font-instrument text-5xl md:text-6xl mt-6">{s.name}</h2>
            <p className="mt-3 leading-relaxed max-w-lg text-white/90">{s.intro}</p>
          </div>
          <a href={lead.path} className="relative block group">
            {photos[lead.path] && <img alt="" src={photos[lead.path]} className="w-full aspect-[2/1] object-cover grayscale mix-blend-luminosity opacity-90 group-hover:grayscale-0 group-hover:mix-blend-normal"/>}
            <div className="mx-5 md:mx-8 py-5 border-t border-white/40">
              <div className="uppercase text-xs tracking-wider mb-2">Em destaque &nbsp; / &nbsp; {stamp(lead)}</div>
              <h3 className="font-serif font-bold text-xl md:text-2xl group-hover:underline">{lead.title}</h3>
            </div>
          </a>
          <button onClick={()=>go(s.id)} className="flex justify-between items-center border-t border-white/40 text-left px-5 md:px-8 py-4 font-bold hover:bg-black/20">Explorar o dossier <span aria-hidden="true">↓</span></button>
        </article>;
      })}
    </div>
    </div>}
    <div id="indice-memoria" className="mt-10 border-t-2 border-stone-900 pt-5 scroll-mt-24">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <h2 className="font-serif font-bold text-3xl">Índice de artigos</h2>
        <input type="search" aria-label="Pesquisar no índice" className="border border-stone-400 p-3 w-full md:w-96 bg-white" value={query} onChange={e=>{search(e.target.value);changeYear("");more(12)}} placeholder="Pesquisar título ou palavra-chave"/>
      </div>
      {!current&&<div className="flex flex-wrap gap-2 my-5">{options.map(([id,name])=><button key={id} aria-pressed={section===id} className={chip+(section===id?"text-white bg-stone-900 border-stone-900":"bg-white border-stone-300")} onClick={()=>go(id)}>{name}</button>)}</div>}
      <div className="flex flex-wrap justify-between gap-3 items-center mt-4 py-3 border-y border-stone-300">
        <select className="bg-white p-2" aria-label="Ano de publicação" value={year} onChange={e=>{changeYear(e.target.value);more(12)}}>
          <option value="">Todos os anos</option>{years.map(y=><option key={y}>{y}</option>)}
        </select>
        <button className="text-sm underline" onClick={()=>sort(!oldest)}>{oldest?"Mais antigos primeiro ↑":"Mais recentes primeiro ↓"}</button>
        <span aria-live="polite" className="text-sm">{list.length} {list.length===1?"artigo":"artigos"}</span>
      </div>
      {list.slice(0,size).map(e=><div key={e.path} className="grid md:grid-cols-[8rem_1fr_2rem] gap-2 md:gap-6 py-5 md:py-6 group border-b border-stone-300 items-baseline">
        <time className="tabular-nums text-sm text-stone-600">{stamp(e)}</time>
        <div><div className="flex gap-3 flex-wrap text-[11px] font-bold uppercase tracking-wider">{e.tags.map(t=><a className="hover:underline py-1" href={topicUrl(t)} style={{color:t==="covid"?sections[0].colour:sections[1].colour}} key={t}>{labels[t]}</a>)}</div>
        <h3 className="font-serif font-bold text-xl md:text-2xl leading-snug mt-2 break-words"><a className="hover:underline" href={e.path}>{e.title}</a></h3></div>
        <span aria-hidden="true" className="hidden md:block text-2xl">↗</span>
      </div>)}
      {!list.length&&<p className="py-6">Não encontrámos artigos para esta pesquisa. <button className="underline" onClick={()=>go("todos")}>Limpar filtros</button></p>}
      {size<list.length&&<button className="block mx-auto mt-6 bg-stone-900 px-6 py-3 font-semibold text-white" onClick={()=>more(size+12)}>Mostrar mais artigos</button>}
    </div>
  </section>;
}
