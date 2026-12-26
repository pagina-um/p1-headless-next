"use client";
import { useState, useEffect } from "react";
import { ArchiveManager } from "./ArchiveManager";
import { Front } from "@/memoria/Front";
import { edition, move, type Desk, type Card } from "@/memoria/model";

const button = "bg-stone-900 text-white font-semibold px-4 py-2 text-sm disabled:opacity-40";
const field = "block w-full border border-gray-300 p-2 text-base font-normal bg-white";
async function request<T>(body:object): Promise<T> {
  const response = await fetch("/admin-memoria/dados",{
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
  });
  const result = await response.json().catch(()=>null);
  if (!response.ok || !result) throw new Error(result?.error || "Pedido falhou. Verifique a sessão.");
  return result;
}
const date = (d:string)=>new Date(d).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon"});

export function Editor({initial}:{initial:Desk}) {
  const [desk,setDesk] = useState(initial);
  const [cards,set] = useState(initial.draft);
  const [query,search] = useState("");
  const [results,show] = useState<Card[]>([]);
  const [note,brief] = useState("");
  const [batch,paste] = useState("");
  const [busy,wait] = useState(false);
  const [message,tell] = useState("");
  const [preview,view] = useState(false);
  const dirty = JSON.stringify(cards)!==JSON.stringify(desk.draft);
  useEffect(()=>{
    function warn(e:BeforeUnloadEvent){ e.preventDefault(); e.returnValue = ""; }
    if (dirty) window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);
  async function run(task:()=>Promise<string>) {
    wait(true); tell("A trabalhar…");
    try {tell(await task())} catch(e){tell(e instanceof Error?e.message:"Erro no pedido.")}
    finally {wait(false)}
  }
  function save(publish:boolean) {
    if(publish && !confirm("Publicar esta selecção na página Memória?")) return;
    void run(async()=>{
      const next = await request<Desk>({action:publish?"publish":"save",cards,version:desk.version});
      setDesk(next); set(next.draft);
      return publish?"Edição publicada.":"Rascunho guardado.";
    });
  }
  function write(index?:number) {
    if(!confirm("Gerar novas chamadas com IA a partir dos artigos publicados? Os textos seleccionados serão substituídos no rascunho local.")) return;
    void run(async()=>{
      const next=cards.slice();
      for(let i=0;i<cards.length;i++){
        if(index!==undefined && index!==i) continue;
        tell("A redigir a chamada "+(i+1)+" de "+cards.length+"…");
        const copy=await request<Pick<Card,"title"|"intro"|"kicker">>({action:"write",path:cards[i].path,position:i,note});
        next[i]={...next[i],...copy};
        set(next.slice());
      }
      return "Confira os textos e as datas nos originais antes de publicar.";
    });
  }
  async function addBatch(){
    const items:unknown = batch.trim().startsWith("[") ? JSON.parse(batch) :
      batch.trim().split(/\s+/).map(path=>({path}));
    if(!Array.isArray(items) || items.length+cards.length>80) throw new Error("Limite de 80 artigos.");
    const next=cards.slice();
    for(const entry of items){
      if(typeof entry?.path!=="string" || !/^(?:https?:\/\/(?:www\.)?paginaum\.pt)?\/\d{4}\//i.test(entry.path)) throw new Error("Endereço inválido.");
      const [article]=await request<Card[]>({action:"search",query:entry.path});
      if(!article) throw new Error("Artigo não encontrado. "+entry.path);
      next.push({...article,...entry,path:article.path});
    }
    const check=edition.safeParse(next);
    if(!check.success) throw new Error("Verifique os campos e os artigos repetidos.");
    set(check.data);paste("");return "Selecção importada pela ordem indicada.";
  }
  return <main className="mx-auto max-w-7xl px-4 py-8">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <h1 className="font-serif font-bold text-4xl">Memória</h1>
      <a className="underline" href="/memoria" target="_blank" rel="noopener">Página pública ↗</a>
    </div>
    <p className="my-3 text-sm">{desk.live?"Publicada em "+date(desk.live.date):"Sem destaques publicados"} · {cards.length} {cards.length===1?"destaque":"destaques"} {dirty && " · Alterações por guardar"}</p>
    <div className="sticky top-0 z-10 bg-gray-100 py-2 flex flex-wrap gap-2 items-center">
      <button className={button} disabled={busy} onClick={()=>view(!preview)}>{preview?"Voltar à edição":"Pré-visualizar destaques"}</button>
      <button className={button} disabled={busy} onClick={()=>save(false)}>Guardar rascunho</button>
      <button className="bg-primary text-white px-4 py-2 font-bold disabled:opacity-40" disabled={busy||!cards.length} onClick={()=>save(true)}>Publicar destaques</button>
      <span role="status" className="text-sm break-words max-w-full">{message}</span>
    </div>
    <div hidden={preview}><ArchiveManager desk={desk} busy={busy} request={request} run={run} update={setDesk}/></div>
    {!preview && <h2 className="font-serif font-bold text-2xl">Destaques da primeira página</h2>}
    {preview?<Front cards={cards} preview/>:
    <fieldset disabled={busy} className="min-w-0 grid lg:grid-cols-3 gap-5 mt-4">
      <aside className="space-y-5 min-w-0">
        <form className="bg-white p-5 space-y-3" onSubmit={e=>{e.preventDefault();void run(async()=>{
          show([]);const list=await request<Card[]>({action:"search",query});show(list);
          return list.length?"Seleccione os artigos.":"Sem resultados. Experimente a ligação directa.";
        })}}>
          <label className="font-bold">Pesquisar no arquivo<input required minLength={2} className={field} placeholder="Título, tema ou ligação" value={query} onChange={e=>search(e.target.value)}/></label>
          <button className={button}>Pesquisar</button>
          {results.map(c=><button type="button" className="block text-left border-t pt-3 disabled:opacity-40" key={c.path}
            disabled={cards.length>=80||cards.some(x=>x.path===c.path)} onClick={()=>set([...cards,c])}>
            <span className="text-primary">+ {c.path.slice(1,11)}</span> {c.title}</button>)}
        </form>
        <div className="bg-white p-5 space-y-3">
          <label className="font-bold">Importar selecção<textarea rows={4} className={field} value={batch} onChange={e=>paste(e.target.value)} placeholder="Uma ligação por linha ou selecção JSON preparada no ChatGPT"/></label>
          <button className={button} disabled={!batch.trim()} onClick={()=>run(addBatch)}>Adicionar pela ordem indicada</button>
        </div>
        <div className="bg-white p-5 space-y-3">
          <label className="font-bold">Orientação editorial<textarea rows={4} maxLength={800} className={field} value={note} onChange={e=>brief(e.target.value)} placeholder="Que aspectos devem ser recordados?"/></label>
          <button className={button} disabled={!cards.length} onClick={()=>write()}>Redigir todas as chamadas com IA</button>
          <p className="text-sm">A IA usa o texto publicado e esta orientação. Reveja as propostas antes de publicar.</p>
        </div>
        <details className="bg-white p-5">
          <summary className="cursor-pointer">Recuperar uma edição</summary>
          {[desk.live,...desk.history].map(issue=>issue&&<button className="block underline mt-3" key={issue.date} onClick={()=>{
            if(confirm("Substituir a selecção local por esta edição?"))set(issue.cards.slice());
          }}>{date(issue.date)} · {issue.cards.length} artigos</button>)}
        </details>
      </aside>
      <section className="lg:col-span-2 min-w-0 space-y-4">
        <p>O primeiro artigo abre a página. A grelha distribui os restantes pelo espaço disponível. Use o mesmo nome de dossier para agrupar artigos.</p>
        {cards.map((c,i)=><div key={c.path} className="p-5 bg-white space-y-3 border-t-4 border-stone-900">
          <div className="flex flex-wrap gap-3 items-center text-sm">
            <strong>{i===0?"Manchete":"Posição "+(i+1)}</strong>
            <a className="underline" href={c.path} target="_blank" rel="noopener">Original ↗</a>
            {i>0&&<><button onClick={()=>set(move(cards,i,0))}>Destacar</button><button onClick={()=>set(move(cards,i,i-1))}>↑ Subir</button></>}
            {i<cards.length-1&&<button onClick={()=>set(move(cards,i,i+1))}>↓ Descer</button>}
            <button className="text-primary" onClick={()=>{if(confirm("Retirar da selecção?"))set(cards.filter(x=>x!==c))}}>Retirar</button>
          </div>
          {(["topic","kicker","title","intro","image"] as const).map((k,j)=><label className="block text-sm font-bold" key={k}>
            {["Dossier","Antetítulo","Título","Apresentação","Imagem (URL)"][j]}
            <textarea className={field} rows={[1,1,2,4,1][j]} maxLength={[80,120,400,900,2048][j]} value={c[k]} onChange={e=>set(cards.map(x=>x===c?{...c,[k]:e.target.value}:x))}/>
          </label>)}
          <button className={button} onClick={()=>write(i)}>Redigir esta chamada com IA</button>
        </div>)}
      </section>
    </fieldset>}
  </main>;
}
