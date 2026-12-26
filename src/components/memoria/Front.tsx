"use client";
import { useState } from "react";
import type { Card } from "@/memoria/model";

function width(index: number, count: number) {
  if (index === 0) return count === 1 ? "md:col-span-6" : "md:col-span-4";
  if (index === 1) return "md:col-span-2";
  const remaining = count - index;
  if (remaining === 1 && count === 3) return "md:col-span-6";
  const tail = (count - 2) % 3;
  return (tail === 1 && remaining <= 4) || (tail === 2 && remaining <= 2)
    ? "md:col-span-3" : "md:col-span-2";
}


export function Front({cards, preview = false}: {cards:Card[];preview?:boolean}) {
  const [filter,setFilter] = useState("");
  const topics = Array.from(new Set(cards.map(c=>c.topic).filter(Boolean)));
  const active = topics.includes(filter) ? filter : "";
  const visible = cards.filter(c=>!active || c.topic===active);
  return <section className="mx-auto max-w-7xl px-4 py-8 text-stone-900">
    <div className="border-t-4 border-stone-900 py-5 flex flex-wrap items-end justify-between gap-4">
      <h1 className="font-instrument text-7xl md:text-9xl">Memória</h1>
      <p className="pb-1 font-serif text-lg italic">Uma selecção do PÁGINA UM</p>
    </div>
    {!preview&&<nav className="flex flex-wrap gap-3 pb-3 text-sm font-bold">
      <a href="#dossiers" className="px-4 py-3 bg-stone-900 text-white">Dossiers temáticos ↓</a>
      <a href="#indice-memoria" className="px-4 py-3 border border-stone-900">Pesquisar no arquivo ↓</a>
    </nav>}
    {!!topics.length && <nav aria-label="Dossiers" className="flex flex-wrap gap-2 py-4">
      {["",...topics].map(t=><button key={t} aria-pressed={t===active} onClick={()=>setFilter(t)}
        className={"break-words max-w-full border px-3 py-2 text-sm "+(active===t?"bg-stone-900 text-white":"bg-white")}>{t||"Todos"}</button>)}
    </nav>}
    {preview && !cards.length && <p className="py-12">A primeira selecção de artigos está em preparação.</p>}
    <div className="mt-4 grid md:grid-cols-6 gap-5">
      {visible.map((c,i)=><a key={c.path} href={c.path} target={preview?"_blank":undefined} rel="noopener"
        className={width(i,visible.length)+" group bg-white border-t-4 border-stone-900 min-w-0 break-words"}>
        {c.image && <img src={c.image} alt="" loading={i<2?"eager":"lazy"} className="w-full aspect-video object-cover" />}
        <article className="p-5">
          <div className="text-xs tracking-wider uppercase text-stone-600">{c.path.slice(1,11).split("/").reverse().join(".")}{c.topic && " · "+c.topic}</div>
          <div className="text-primary text-sm font-bold mt-4">{c.kicker}</div>
          <h2 className={"font-serif font-bold mt-2 group-hover:underline "+(i===0?"text-3xl md:text-4xl":"text-2xl")}>{c.title}</h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line">{c.intro}</p>
        </article>
      </a>)}
    </div>
  </section>;
}
