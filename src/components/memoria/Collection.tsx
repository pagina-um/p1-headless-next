"use client";
import {useEffect,useState} from "react";
import {matches,stamp,labels,inSection,topicUrl,type Entry} from "@/memoria/archive";

import {dossiers, identity} from "@/memoria/dossiers";

export function rotate<T>(items:T[],at:number){
  return items.slice(at).concat(items.slice(0,at));
}

function Gallery({entries,photos,start}:{entries:Entry[];photos:Record<string,string>;start:number}){
  const items=dossiers.flatMap(d=>{
    const group=entries.filter(e=>inSection(e,d.id));
    if(!group.length)return [];
    const lead=group.find(e=>e.path===d.lead)??group[0];
    return [{...identity(d.id),id:d.id,title:d.title,count:group.length,image:photos[lead.path],number:String(dossiers.indexOf(d)+1).padStart(2,"0")}];
  });
  const [offset,setOffset]=useState(start);
  const total=items.length;
  const key="p1.memoria.proxima";
  useEffect(()=>{
    if(!total)return;
    try{
      const saved=sessionStorage.getItem(key);
      const index=saved===null?start:Number(saved);
      const current=Number.isInteger(index)&&index>=0&&index<total?index:0;
      setOffset(current);
      sessionStorage.setItem(key,String((current+1)%total));
    }catch{/* Server selection also works without storage. */}
  },[start,total]);
  function turn(step:number){
    const next=(offset+step+total)%total;
    setOffset(next);
    try{sessionStorage.setItem(key,String((next+1)%total))}catch{}
  }
  const [hero,...others]=rotate(items,offset);
  const small="text-[11px] font-bold uppercase tracking-[0.14em]";
  return <div id="dossiers" className="scroll-mt-24">
    <header className="flex items-center justify-between flex-wrap gap-3 pt-5 pb-4 border-b-2 border-stone-900 mb-5">
      <h1 className="font-instrument text-[clamp(4rem,10vw,8rem)] leading-none tracking-tight">Memória</h1>
      <div className="flex flex-wrap gap-4 items-center text-sm font-bold">
        <span>{total} dossiers</span>
        <a className="border-l pl-4 border-stone-400 underline underline-offset-4" href="#indice-memoria">Pesquisar {entries.length} artigos ↓</a>
      </div>
    </header>
    <div className="mb-6 md:mb-8">
      <p className="font-serif italic text-[clamp(1.5rem,3.2vw,2.5rem)] leading-[1.15] tracking-tight text-balance">
        Por cá, temos o inconveniente de não esquecer.
      </p>
      <p className="mt-3 max-w-4xl font-serif text-base leading-relaxed md:text-xl md:leading-relaxed text-stone-800">
        Os protagonistas mudam de funções, os governos sucedem-se e os escândalos saem das primeiras páginas. Neste arquivo temático, o PÁGINA UM recupera aquilo que muitos prefeririam ver esquecido.
      </p>
    </div>
    {hero&&<div className="relative text-white" style={{backgroundColor:hero.ink}}>
      <a aria-live="polite" href={"/memoria/"+hero.id} className="grid md:grid-cols-[46%_54%] group">
        <div className="relative min-h-0 overflow-hidden aspect-[2/1] md:aspect-auto md:order-last md:min-h-[420px] bg-black/10">
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center text-[9rem] font-instrument opacity-30">{hero.number}</span>
          {hero.image&&<img key={hero.id} alt="" src={hero.image} className="absolute inset-0 w-full h-full object-cover" onError={e=>e.currentTarget.hidden=true}/>}
        </div>
        <div className="p-6 md:p-9 lg:p-12 pb-20 md:pb-24 lg:pb-28 self-center min-w-0">
          <div className={small}>{hero.section} · {hero.count} artigos</div>
          <h2 className="font-instrument text-[clamp(2.6rem,5vw,5rem)] leading-[1.02] my-5 break-words">{hero.title}</h2>
          <p className="text-base lg:text-xl leading-relaxed">{hero.summary}</p>
          <span className="inline-block mt-5 border-b border-white/60 pb-1 font-bold group-hover:border-white">Ler o dossier ↗</span>
        </div>
      </a>
      {total>1&&<div className="absolute bottom-5 left-6 md:left-9 lg:left-12 flex items-center gap-3">
        <button type="button" aria-label="Dossier anterior" className="border border-white/60 w-11 h-11 text-2xl hover:bg-white/20" onClick={()=>turn(-1)}>←</button>
        <span className="tabular-nums text-sm">{offset+1} / {total}</span>
        <button type="button" aria-label="Dossier seguinte" className="border border-white/60 w-11 h-11 text-2xl hover:bg-white/20" onClick={()=>turn(1)}>→</button>
      </div>}
    </div>}
    {!!others.length&&<nav aria-label="Dossiers temáticos" className="mt-9">
      <h2 className="font-serif font-bold text-3xl mb-5">Outros dossiers</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-x-6 gap-y-9">
      {others.map((d,i)=><a key={d.id} href={"/memoria/"+d.id} className={"group min-w-0 border-t-4 "+(i<2||i>=14?"lg:col-span-3":"lg:col-span-2")} style={{borderColor:d.ink}}>
        <div className={small+" py-3 flex justify-between gap-2"} style={{color:d.ink}}><span>{d.section}</span><span className="whitespace-nowrap">{d.count} artigos</span></div>
        <div className="relative aspect-video overflow-hidden" style={{backgroundColor:d.ink}}>
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center font-instrument text-9xl text-white/40">{d.number}</span>
          {d.image&&<img loading="lazy" alt="" src={d.image} className="absolute inset-0 w-full h-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105" onError={e=>e.currentTarget.hidden=true}/>}
        </div>
        <h3 className={"font-instrument leading-tight mt-4 mb-2 group-hover:underline decoration-1 underline-offset-4 "+(i<2?"text-4xl md:text-5xl":"text-4xl")}>{d.title}</h3>
        <p className="leading-relaxed text-stone-700">{d.summary}</p>
        <span className="block font-bold text-sm mt-3" style={{color:d.ink}}>Ler o dossier ↗</span>
      </a>)}
      </div>
    </nav>}
  </div>;
}

export function Collection({entries,photos={},start=0,current}:{current?:string;entries:Entry[];photos?:Record<string,string>;start?:number}) {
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
    {!current&&<Gallery entries={entries} photos={photos} start={start}/>}
    <div id="indice-memoria" className="mt-10 border-t-2 border-stone-900 pt-5 scroll-mt-24">
      <div className="flex flex-wrap gap-4 items-center justify-between">
        <h2 className="font-serif font-bold text-3xl">Índice de artigos</h2>
        <input type="search" aria-label="Pesquisar no índice" className="border border-stone-400 p-3 w-full md:w-96 bg-white" value={query} onChange={e=>{search(e.target.value);changeYear("");more(12)}} placeholder="Pesquisar título ou palavra-chave"/>
      </div>
      {(!current||current==="acesso")&&<div className="flex flex-wrap gap-2 my-5">{options.filter(([id])=>!current||["todos","cada","tribunais"].includes(id)).map(([id,name])=><button key={id} aria-pressed={section===id} className={chip+(section===id?"text-white bg-stone-900 border-stone-900":"bg-white border-stone-300")} onClick={()=>go(id)}>{name}</button>)}</div>}
      <div className="flex flex-wrap justify-between gap-3 items-center mt-4 py-3 border-y border-stone-300">
        <select className="bg-white p-2" aria-label="Ano de publicação" value={year} onChange={e=>{changeYear(e.target.value);more(12)}}>
          <option value="">Todos os anos</option>{years.map(y=><option key={y}>{y}</option>)}
        </select>
        <button className="text-sm underline" onClick={()=>sort(!oldest)}>{oldest?"Mais antigos primeiro ↑":"Mais recentes primeiro ↓"}</button>
        <span aria-live="polite" className="text-sm">{list.length} {list.length===1?"artigo":"artigos"}</span>
      </div>
      {list.slice(0,size).map(e=><div key={e.path} className="grid md:grid-cols-[8rem_1fr_2rem] gap-2 md:gap-6 py-5 md:py-6 group border-b border-stone-300 items-baseline">
        <time className="tabular-nums text-sm text-stone-600">{stamp(e)}</time>
        <div><div className="flex gap-3 flex-wrap text-[11px] font-bold uppercase tracking-wider">{e.tags.map(t=><a className="hover:underline py-1" href={topicUrl(t)} style={{color:identity(t).ink}} key={t}>{labels[t]}</a>)}</div>
        <h3 className="font-serif font-bold text-xl md:text-2xl leading-snug mt-2 break-words"><a className="hover:underline" href={e.path}>{e.title}</a></h3></div>
        <span aria-hidden="true" className="hidden md:block text-2xl">↗</span>
      </div>)}
      {!list.length&&<p className="py-6">Não encontrámos artigos para esta pesquisa. <button className="underline" onClick={()=>go("todos")}>Limpar filtros</button></p>}
      {size<list.length&&<button className="block mx-auto mt-6 bg-stone-900 px-6 py-3 font-semibold text-white" onClick={()=>more(size+12)}>Mostrar mais artigos</button>}
    </div>
  </section>;
}
