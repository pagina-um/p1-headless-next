"use client";
import {useState,useEffect} from "react";
import {combine, labels, tags, matches, stamp, type Entry, type Tag} from "@/memoria/archive";
import type {Card, Desk} from "@/memoria/model";

type Props={
  desk:Desk;
  busy:boolean;
  run:(task:()=>Promise<string>)=>Promise<void>;
  request:<T>(body:object)=>Promise<T>;
  update:(desk:Desk)=>void;
};
export function ArchiveManager({desk,busy,run,request,update}:Props) {
  const [changes,edit]=useState<Entry[]>(desk.archive??[]);
  const [term,search]=useState("");
  const [category,filter]=useState("all");
  const [max,limit]=useState(15);
  const [query,lookup]=useState("");
  const [results,show]=useState<Card[]>([]);
  const [dirty,setDirty]=useState(false);
  useEffect(()=>{
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue="";}
    if(dirty)window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);
  const all=combine(changes);
  const visible=all.filter(e=>matches(e,term)&&(category==="hidden"?!e.tags.length:
    category==="all"?e.tags.length:e.tags.includes(category as Tag)));
  function mark(e:Entry,tag:Tag){
    const next=e.tags.includes(tag)?e.tags.filter(t=>t!==tag):[...e.tags,tag];
    edit(prev=>[...prev.filter(x=>x.path!==e.path),{path:e.path,title:e.title,tags:next,edition:2}]);
    setDirty(true);
  }
  function controls(e:Entry){
    return <article className="py-4 border-b border-stone-300 grid gap-2 md:grid-cols-2" key={e.path}>
      <a target="_blank" rel="noopener" className="hover:underline break-words" href={e.path}>
        <span className="block text-xs text-stone-600">{stamp(e)}</span>{e.title} ↗
      </a>
      <details className="min-w-0">
        <summary className="cursor-pointer font-semibold text-sm py-2">{e.tags.length?e.tags.map(t=>labels[t]).join(" · "):"Escolher temas"} — Editar</summary>
        <div className="grid gap-1">
        {tags.map(t=><label key={t} className={"cursor-pointer p-2 text-sm "+(e.tags.includes(t)?"bg-stone-900 text-white":"bg-white border")}>
          <input type="checkbox" className="mr-2" checked={e.tags.includes(t)} onChange={()=>mark(e,t)}/>{labels[t]}
        </label>)}
      </div></details>
    </article>;
  }
  return <details className="my-4 bg-white border border-stone-300 p-4 md:p-6" onToggle={e=>{if(!e.currentTarget.open && dirty)e.currentTarget.open=true}}>
    <summary className="cursor-pointer font-serif font-bold text-xl">Gerir arquivo temático · {all.filter(e=>e.tags.length).length} artigos {dirty&&" · Por publicar"}</summary>
    <fieldset className="min-w-0" disabled={busy}>
      <p className="my-4">Marque as secções de cada artigo. Desmarque todas para o retirar do arquivo. O original permanece no jornal. Estas alterações são independentes dos destaques.</p>
      <form className="p-4 bg-stone-100" onSubmit={e=>{e.preventDefault();void run(async()=>{
        show([]);
        const list=await request<Card[]>({action:"search",query});show(list);
        return list.length?"Marque os temas dos artigos a acrescentar.":"Sem resultados.";
      })}}>
        <label className="font-bold">Acrescentar artigos do jornal
          <input className="block w-full my-2 p-3 border font-normal" required minLength={2} placeholder="Palavras-chave ou ligação do PÁGINA UM" value={query} onChange={e=>lookup(e.target.value)}/>
        </label>
        <div className="flex gap-2 flex-wrap">
          <button className="bg-stone-900 text-white py-2 px-4">Procurar no jornal</button>
          {results.length>0&&<button type="button" className="underline" onClick={()=>show([])}>Fechar resultados</button>}
        </div>
        {results.map(c=>controls(all.find(e=>e.path===c.path)??{title:c.title,path:c.path,tags:[]}))}
      </form>
      <div className="sticky top-16 z-[5] flex flex-wrap gap-3 bg-white py-3 border-b">
        <button className="bg-primary text-white px-4 py-2 disabled:opacity-40" disabled={!dirty} onClick={()=>run(async()=>{
          const next=await request<Desk>({action:"archive",version:desk.version,changes});
          update(next);setDirty(false);return "Arquivo actualizado.";
        })}>Publicar alterações do arquivo</button>
        {dirty&&<button className="underline" onClick={()=>{edit(desk.archive??[]);setDirty(false)}}>Anular alterações</button>}
      </div>
      <div className="flex flex-wrap gap-3 mt-4 items-center">
        <input type="search" aria-label="Filtrar o arquivo" placeholder="Filtrar título, ano ou tema" className="p-2 border w-full md:w-72" value={term} onChange={e=>{search(e.target.value);limit(15)}}/>
        <select aria-label="Secção" className="p-2 border max-w-full" value={category} onChange={e=>{filter(e.target.value);limit(15)}}>
          <option value="all">Todos os temas</option>
          {tags.map(t=><option key={t} value={t}>{labels[t]}</option>)}
          <option value="hidden">Retirados</option>
        </select>
        <span>{visible.length} resultados</span>
      </div>
      {visible.slice(0,max).map(controls)}
      {visible.length>max&&<button className="my-3 underline" onClick={()=>limit(max+20)}>Mostrar mais</button>}
    </fieldset>
  </details>;
}
