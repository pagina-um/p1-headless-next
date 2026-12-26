import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { combine, inSection, stamp } from "@/memoria/archive";
import { coverPhotos } from "@/memoria/Covers";
import { dossiers,groups,related } from "@/memoria/dossiers";
import { Collection } from "@/memoria/Collection";
import { readDesk } from "@/memoria/store";

type Props={params:Promise<{dossier:string}>};
export const dynamic="force-dynamic";
export async function generateMetadata({params}:Props){
  const {dossier}=await params;
  const story=dossiers.find(d=>d.id===dossier);
  if(!story)return {};
  const title=story.title+" | Memória | PÁGINA UM";
  const description=story.body[0].slice(0,158).replace(/\s+\S*$/,"")+"…";
  return {title,description,alternates:{canonical:"/memoria/"+dossier},openGraph:{title,description,type:"article" as const}};
}
export default async function Dossier({params}:Props){
  const {dossier}=await params;
  const story=dossiers.find(d=>d.id===dossier);
  if(!story)notFound();
  const {archive}=await readDesk();
  const entries=combine(archive??[]).filter(e=>inSection(e,story.id));
  if(!entries.length)notFound();
  const group=groups.find(g=>g.ids.includes(story.id));
  const lead=entries.find(e=>e.path===story.lead)??entries[0];
  const photos=await coverPhotos([lead.path]);
  const links=related(entries,story.id);
  return <><Header section="Memória"/><main className="bg-[#f8f6f0] text-stone-900">
    <article className="max-w-7xl mx-auto px-4 py-8">
      <nav className="border-y border-stone-400 py-3 flex flex-wrap gap-3 justify-between text-sm font-bold">
        <a href="/memoria#dossiers">← Todos os dossiers</a>
        <a href="#indice-memoria">Consultar {entries.length} artigos ↓</a>
      </nav>
      <p className="mt-8 uppercase tracking-widest font-bold text-xs" style={{color:group?.colour}}>Memória &nbsp; / &nbsp; {group?.title}</p>
      <h1 className="font-instrument text-5xl md:text-7xl my-6 break-words">{story.title}</h1>
      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr] items-start">
        <div className="space-y-5 text-lg md:text-xl leading-relaxed md:leading-relaxed">
          {story.body.map((p,i)=><p key={i}>{p}</p>)}
        </div>
        <a className="text-white group block" style={{background:group?.colour}} href={lead.path}>
          {photos[lead.path]&&<img src={photos[lead.path]} alt="" className="aspect-video w-full object-cover"/>}
          <div className="p-5">
            <div className="text-xs uppercase tracking-wider mb-3">Do arquivo &nbsp; / &nbsp; {stamp(lead)}</div>
            <h2 className="font-serif font-bold text-2xl group-hover:underline">{lead.title}</h2>
          </div>
        </a>
      </div>
      {story.id==="escolas"&&<aside className="mt-7 border-l-4 border-stone-900 pl-4 space-y-2">
        <p className="font-bold">Para acompanhar a investigação</p>
        <a className="block underline" href="/2026/12/13/direito-de-resposta-da-advance-station">Direito de resposta da Advance Station</a>
        <a className="block underline" href="/2026/09/18/como-e-que-uma-empresa-conseguiu-fazer-vendas-em-escolas-publicas">Podcast · Como é que uma empresa conseguiu fazer vendas em escolas públicas?</a>
      </aside>}
      {!!links.length&&<nav aria-label="Dossiers relacionados" className="mt-8 flex gap-3 flex-wrap items-baseline">
        <strong>Artigos em comum</strong>
        {links.map(d=><a key={d.id} href={"/memoria/"+d.id} className="underline underline-offset-4">{d.title} ({d.count})</a>)}
      </nav>}
    </article>
    <Collection entries={entries} leads={[]} photos={{}} current={story.id}/>
  </main><PostFooter/></>;
}
