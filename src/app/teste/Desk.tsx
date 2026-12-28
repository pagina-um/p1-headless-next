"use client"
import { useState, useEffect, useRef } from "react"
import { Logo } from "@/components/ui/Logo"
import { Monitor, Smartphone, Undo2, Search, ArrowDown, ArrowUp, Crown, X, Settings2 } from "lucide-react"
import { models, place, restore, type Edition, type Article } from "./model"

const key = "p1:teste:capa:1"
const btn = "inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold rounded border border-gray-200 hover:bg-stone-100 disabled:opacity-40"
const red = "inline-flex items-center justify-center gap-2 rounded text-sm font-semibold px-3 py-2 bg-primary hover:bg-primary-dark text-white"
const fold = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
const rank = (i:number) => String(i+1).padStart(2,"0")
const name = (i:number) => i===0 ? "Manchete" : (i+1)+".ª posição"

export default function Desk({articles,initial,matched}:{articles:Article[],initial:string[],matched:number}) {
  const base:Edition = {desktop:initial, mobile:null, model:0}
  const [e,set] = useState(base)
  const [past,history] = useState<Edition[]>([])
  const [phone,mobile] = useState(false)
  const [preview,view] = useState(false)
  const [q,search] = useState("")
  const [section,filter] = useState("")
  const [notice,say] = useState("")
  const [selected,select] = useState(articles[0])
  const [to,target] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const ids = phone && e.mobile ? e.mobile : e.desktop
  const byId = new Map(articles.map(a=>[a.id,a]))
  const list = ids.map(id=>byId.get(id)!)
  const visible = articles.filter(a=>(!section || section===a.section) && fold([a.title,a.author,a.section].join(" ")).includes(fold(q.trim())))
  useEffect(()=>{
    mobile(window.innerWidth<900)
    try {
      const shared = location.hash.startsWith("#capa=")
      const raw = shared ? decodeURIComponent(location.hash.slice(6)) : localStorage.getItem(key)
      if(raw) {
        set(restore(raw,base))
        view(shared)
        say(shared?"Prova partilhada · sem alterações ao rascunho local":"Rascunho local recuperado")
      }
    } catch { say("Não foi possível recuperar a prova.") }
    // Read a draft only on first mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[])
  function change(next:Edition,message:string) {
    history([...past.slice(-29),e])
    set(next)
    say(message+" · por guardar")
  }
  function move(a:Article,i:number,swap=false) {
    if(ids.indexOf(a.id)===i) return
    const next=place(ids,a.id,i,swap)
    change(phone && e.mobile ? {...e,mobile:next} : {...e,desktop:next},name(i)+" · "+a.title.slice(0,42)+"…")
  }
  function open(a:Article) {
    select(a)
    target(ids[0]===a.id ? Math.min(1,ids.length-1) : 0)
    dialog.current?.showModal()
  }
  function save() {
    try {
      localStorage.setItem(key,JSON.stringify(e))
      window.history.replaceState(null,"",location.pathname)
      say("Rascunho guardado neste navegador")
    } catch { say("Não foi possível guardar neste navegador.") }
  }
  async function share() {
    const url=location.origin+location.pathname+"#capa="+encodeURIComponent(JSON.stringify({...e,desktop:e.desktop.slice(0,12),mobile:e.mobile?.slice(0,12)??null}))
    try { await navigator.clipboard.writeText(url); say("Ligação copiada · inclui as 12 posições de cada versão") }
    catch { window.prompt("Copiar ligação da prova",url) }
  }
  const compact=phone
  function story(a:Article,i:number,kind:"hero"|"side"|"normal"|"wide"|"pair") {
    const big=kind==="hero"||kind==="wide"||kind==="pair"
    const side=kind==="side"
    const wide=kind==="wide"
    return <article key={a.id} className="min-w-0 border-t border-stone-300 pt-3">
      {!preview && <div className="mb-2 flex items-center gap-1 text-xs text-stone-600">
        <button className="mr-auto flex items-center gap-2 font-semibold hover:text-primary" onClick={()=>open(a)}>
          <span className="bg-stone-900 text-white px-2 py-1">{rank(i)}</span>{i===0?"Manchete":"Alterar"} <Settings2 size={14}/>
        </button>
        {i>0 && <><button className="p-2 hover:text-primary" title="Fazer manchete" onClick={()=>move(a,0)}><Crown size={16}/></button>
        <button className="p-2" title="Subir" onClick={()=>move(a,i-1)}><ArrowUp size={16}/></button></>}
        {i<ids.length-1 && <button className="p-2" title="Descer" onClick={()=>move(a,i+1)}><ArrowDown size={16}/></button>}
      </div>}
      <a href={a.url} target="_blank" rel="noopener noreferrer" className={"group block "+(wide&&a.image?"grid grid-cols-2 gap-6 items-center":compact&&!big&&a.image?"flex gap-3":"")}>
        {a.image && (!side||i===1) && <img loading={i<3?"eager":"lazy"} alt="" src={a.image} className={compact&&!big?"w-24 h-20 object-cover shrink-0":"w-full object-cover mb-3 "+(side?"aspect-[2/1]":"aspect-video")}/>}
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-wider font-bold text-primary mb-1">{a.section}</div>
          <h2 className={"font-serif font-bold leading-tight group-hover:text-primary break-words "+(big?(compact||kind==="pair"?"text-2xl":"text-4xl"):side||compact?"text-lg":"text-2xl")}>{a.title}</h2>
          {big&&a.lead&&<p className="text-stone-600 mt-3 leading-relaxed line-clamp-4">{a.lead}</p>}
          <div className="mt-2 text-xs text-stone-500">{a.author} · {a.date.slice(0,10).split("-").reverse().join("/")}</div>
        </div>
      </a>
    </article>
  }
  const start = compact?1:e.model===0?3:e.model===1?1:2
  return <main className="text-stone-900 min-h-screen">
    <header className="bg-white border-b border-gray-200">
      <div className="max-w-[1640px] mx-auto flex flex-wrap items-center gap-3 px-4 py-3">
        <Logo className="!w-36"/>
        <div className="border-l pl-3 mr-auto"><h1 className="font-serif font-bold text-lg">Primeira página</h1>
          <div className="text-[11px] font-bold text-primary tracking-wider uppercase">Ensaio · sem publicação</div></div>
        {!preview&&<><button className={btn} disabled={!past.length} onClick={()=>{set(past[past.length-1]);history(past.slice(0,-1));say("Alteração anulada · por guardar")}}><Undo2 size={16}/> Anular</button>
        <button className={btn} onClick={save}>Guardar rascunho</button></>}
        <button className={btn} onClick={share}>Copiar prova</button>
        <button className={red} onClick={()=>{view(!preview);window.scrollTo(0,0)}}>{preview?"Voltar à edição":"Ver capa"}</button>
      </div>
    </header>
    <div className="max-w-[1640px] mx-auto p-3 lg:p-5">
      <div className="flex flex-wrap gap-2 items-center mb-3">
        {!preview && models.map((m,i)=><button key={m} aria-pressed={e.model===i} onClick={()=>change({...e,model:i},m)} className={e.model===i?"bg-stone-900 text-white px-3 py-2 rounded text-sm font-semibold":btn+" bg-white"}>
        {m}</button>)}
        <div className="flex gap-1 sm:ml-auto">
          {[false,true].map(p=><button key={String(p)} aria-pressed={phone===p} onClick={()=>mobile(p)} className={btn+(phone===p?" bg-white text-primary border-primary":"")}>{p?<Smartphone size={16}/>:<Monitor size={16}/>}{p?"Telemóvel":"Computador"}</button>)}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 justify-between text-xs items-center mb-3 text-stone-600">
        {!preview&&<label className="flex items-center gap-2"><input type="checkbox" checked={!e.mobile} onChange={()=>{if(!e.mobile||confirm("Substituir a ordem do telemóvel pela do computador?")) change({...e,mobile:e.mobile?null:e.desktop.slice()},e.mobile?"Ordem comum":"Ordens separadas")}}/>Usar a mesma ordem nos dois ecrãs</label>}
        <span role="status">{notice||(!preview?"A prova mostra as primeiras 12 posições.":"")}</span>
      </div>
      <div className={preview?"":"grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] items-start"}>
        {!preview&&<aside className="bg-white border p-4 lg:sticky lg:top-3 min-w-0">
          <div className="flex items-center justify-between mb-3"><h2 className="font-bold text-xl">Artigos</h2><span className="text-sm text-stone-500">{visible.length} de {articles.length}</span></div>
          <div className="border flex items-center gap-2 p-2"><Search size={16}/><input aria-label="Pesquisar artigos" placeholder="Título, autor ou secção" className="min-w-0 w-full text-sm" value={q} onChange={ev=>search(ev.target.value)}/>{q&&<button aria-label="Limpar" onClick={()=>search("")}><X size={16}/></button>}</div>
          <select aria-label="Secção" className="my-2 w-full border p-2 text-sm bg-white" value={section} onChange={ev=>filter(ev.target.value)}><option value="">Todas as secções</option>{Array.from(new Set(articles.map(a=>a.section))).sort().map(s=><option key={s}>{s}</option>)}</select>
          <div className="overflow-y-auto max-h-60 lg:max-h-[calc(100vh-265px)] pr-2">
            {!visible.length&&<p className="p-3 text-sm">Sem resultados.</p>}
            {visible.map(a=>{
              const i=ids.indexOf(a.id)
              return <div key={a.id} className="py-3 border-t">
                <div className="text-[11px] text-stone-500 mb-1">{a.date.slice(5,10).split("-").reverse().join("/")} · {a.section} {i<12&&<b className="text-primary"> · Na capa {rank(i)}</b>}</div>
                <button onClick={()=>open(a)} className="text-left text-sm font-semibold leading-snug hover:text-primary">{a.title}</button>
                <div className="flex gap-1 mt-2">{[0,1,2].slice(0,ids.length).map(n=><button key={n} disabled={i===n} onClick={()=>move(a,n)} className={btn+" !py-1 !px-2 "+(n===0?"text-primary":"")}>{n===0?"Manchete":(n+1)+".ª"}</button>)}
                <button className={btn+" !py-1 !px-2"} onClick={()=>open(a)}>Mover…</button></div>
              </div>
            })}
          </div>
          <button className="mt-3 text-xs underline" onClick={()=>change(base,"Ordem inicial reposta")}>Repor ordem inicial ({matched} artigos da capa actual)</button>
        </aside>}
        <div className="min-w-0 overflow-x-auto">
          <section className={"bg-white mx-auto border p-4 "+(compact?"max-w-[390px]":"min-w-[810px] max-w-7xl lg:p-6")}>
            <div className="border-b-4 border-stone-900 pb-4 flex items-center justify-between gap-3">
              <Logo className={compact?"!w-40":"!w-56"}/>
              <span className="text-[11px] uppercase tracking-wider text-stone-500">{compact?"Prova":"Prova de primeira página"}</span>
            </div>
            {compact?list.slice(0,1).map(a=>story(a,0,"hero")):e.model===0?
              <div className="grid grid-cols-3 gap-6"><div className="col-span-2">{list.slice(0,1).map(a=>story(a,0,"hero"))}</div>
              <div className="space-y-4">{list.slice(1,3).map((a,i)=>story(a,i+1,"side"))}</div></div>:
              e.model===1?list.slice(0,1).map(a=>story(a,0,"wide")):
              <div className="grid grid-cols-2 gap-6">{list.slice(0,2).map((a,i)=>story(a,i,"pair"))}</div>}
            <div className={compact?"mt-4 space-y-4":"mt-6 grid grid-cols-3 gap-5"}>{list.slice(start,12).map((a,i)=>story(a,i+start,"normal"))}</div>
          </section>
        </div>
      </div>
    </div>
    <dialog ref={dialog} className="w-[94%] max-w-lg p-5 rounded backdrop:bg-black/50">
      <div className="flex items-center justify-between"><h2 className="font-bold text-2xl">Alterar posição</h2><button aria-label="Fechar" onClick={()=>dialog.current?.close()}><X/></button></div>
      <p className="my-4 text-sm font-semibold">{selected?.title}</p>
      <label className="text-sm">Destino
        <select className="border block w-full p-2 my-2 bg-white" value={to} onChange={ev=>target(Number(ev.target.value))}>
        {list.map((a,i)=><option key={a.id} value={i}>{name(i)} · {a.title.slice(0,38)}</option>)}</select>
      </label>
      <p className="text-sm text-stone-600 mb-4">{list[to]?.title}</p>
      <p className="text-sm mb-4">Mover desloca as notícias intermédias uma posição. Trocar permuta apenas os dois artigos.</p>
      <div className="flex gap-2"><button className={red} onClick={()=>{move(selected,to);dialog.current?.close()}}>Mover</button><button className={btn} onClick={()=>{move(selected,to,true);dialog.current?.close()}}>Trocar</button></div>
    </dialog>
  </main>
}
