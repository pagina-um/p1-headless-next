"use client"
import { useState, useEffect, useRef } from "react"
import { Logo } from "@/components/ui/Logo"
import { Monitor, Smartphone, Undo2, Search, ArrowDown, ArrowUp, Crown, X, Settings2 } from "lucide-react"
import { models, place, restore, type Edition as Ranking, type Article } from "./model"

import { MemoryCard } from "@/components/memoria/MemoryCard"
import { ShopPromoBlock } from "@/components/blocks/ShopPromoBlock"
import { SHOP_PROMOS, isShopPromoType } from "@/config/shopPromos"
import { CulturaSupplement } from "@/components/blocks/CulturaSupplement"
import { CulturaFacebook } from "@/components/blocks/CulturaFacebook"
import { RevistaPreview } from "@/components/revistas/RevistaPreview"
import { youtubeId } from "@/video/model"

const titles = {
  memoria:"Memória", shopBrasCubas:"Correio Mercantil de Brás Cubas",
  shopPrimado:"Primado do Direito", shopValores:"Valores em vez de Ideologias",
  shopStore:"Loja PÁGINA UM", semanal:"Revista Semanal", suplemento:"Revista Cultura",
  cultura:"Suplemento Cultura", facebook:"Cultura no Facebook", dados:"DATAPOLIS",
  apoio:"Donativos", boletim:"Newsletter", chamada:"Chamada personalizada",
  anuncio:"Publicidade", video:"Vídeo do YouTube", linha:"Separador de secção"
}
type Kind = keyof typeof titles
type Insert = { kind:Kind; at:number; phone:number; width:number; title:string; url:string; image:string; text:string }
type Edition = Ranking & { inserts:Insert[] }
const blank = (kind:Kind,at:number,width=3):Insert=>({kind,at,phone:-2,width,title:"",url:"",image:"",text:""})
const samples = [blank("memoria",3),blank("shopBrasCubas",6,1),blank("shopPrimado",6,1),
  blank("shopValores",6,1),blank("dados",9),blank("semanal",12,2),blank("shopStore",12,1),blank("cultura",18)]
const anchors=[0,-1,3,6,9,12,15,18,21,24,99]
const position=(n:number)=>n===99?"Oculto":n===-2?"Seguir computador":n===-1?"Lateral da abertura":n===0?"Antes da manchete":"Após a notícia "+n
const flexible=(k:Kind)=>["chamada","anuncio","video","linha"].includes(k)
function validUrl(s:string) {
  try {
    const u=new URL(s)
    return u.protocol==="https:" && !u.username && !u.password
  } catch {return false}
}
function valid(b:Insert) {
  return b && Object.prototype.hasOwnProperty.call(titles,b.kind) && anchors.includes(b.at)
    && (b.phone===-2 || (b.phone!==-1 && anchors.includes(b.phone))) && [1,2,3].includes(b.width)
    && [b.title,b.url,b.image,b.text].every(s=>typeof s==="string"&&s.length<=1600)
    && (!flexible(b.kind) || (b.title.trim() && (b.kind==="linha" || (validUrl(b.url)
    && (!b.image||validUrl(b.image)) && (b.kind!=="video"||youtubeId(b.url))))))
}
function recover(raw:string,base:Edition):Edition {
  const saved=JSON.parse(raw).inserts
  if(saved!==undefined && (!Array.isArray(saved)||!saved.every(valid))) throw Error()
  return {...restore(raw,base),inserts:saved??samples}
}
function Card({b,vertical,slot}:{b:Insert;vertical:boolean;slot:string}) {
  const shop=b.kind+(vertical?"Vertical":"Horizontal")
  if(isShopPromoType(shop)) return <div className={SHOP_PROMOS[shop].orientation==="vertical"?"h-[340px]":"h-[172px]"}><ShopPromoBlock type={shop} isAdmin={false}/></div>
  if(b.kind==="memoria") return <div className={vertical?"h-[400px]":"h-[260px]"}><MemoryCard horizontal={!vertical} slot={slot} admin={false}/></div>
  if(b.kind==="cultura") return <div className="h-28"><CulturaSupplement compact={vertical} isAdmin={false}/></div>
  if(b.kind==="facebook") return <div className="h-28"><CulturaFacebook compact={vertical} isAdmin={false}/></div>
  if(b.kind==="semanal"||b.kind==="suplemento") return <a className="block" href={b.kind==="semanal"?"https://paginaum.pt/revistas":"https://paginaum.pt/cultura/revistas"} target="_blank" rel="noopener noreferrer"><RevistaPreview cultura={b.kind==="suplemento"}/></a>
  if(b.kind==="linha") return <h2 className="text-3xl font-bold text-primary-dark border-b-2 border-primary py-2 break-words">{b.title}</h2>
  const fixed = b.kind==="dados"?["https://paginaum.pt/datapolis","DATAPOLIS","Explore os projectos de jornalismo de dados","bg-sky-950"]:
    b.kind==="boletim"?["https://pagina-um.kit.com/53291313d7","Newsletter","Receba as novidades do PÁGINA UM","bg-primary-dark"]:
    b.kind==="apoio"?["https://paginaum.pt/donativos","Apoie o PÁGINA UM","O jornalismo independente só depende dos leitores.","bg-slate-800"]:null
  if(fixed) return <a className={"block text-white p-6 text-center "+fixed[3]} href={fixed[0]} target="_blank" rel="noopener noreferrer"><h2 className="text-2xl font-bold">{fixed[1]} ↗</h2><p className="text-sm mt-2">{fixed[2]}</p></a>
  const image=b.kind==="video"?"https://i.ytimg.com/vi/"+youtubeId(b.url)+"/hqdefault.jpg":b.image
  return <a href={b.url} target="_blank" rel="noopener noreferrer" className="block border p-3 break-words bg-stone-50 text-center">
    <div className="text-[11px] uppercase tracking-wider mb-2 font-semibold">{b.kind==="anuncio"?"Publicidade":b.kind==="video"?"Ver vídeo":"Destaque"} · {new URL(b.url).hostname} ↗</div>
    {image&&<img src={image} alt="" referrerPolicy="no-referrer" loading="lazy" className="w-full max-h-80 object-contain mb-2"/>}
    <h2 className="font-bold text-2xl">{b.title}</h2><p className="text-sm mt-1">{b.text}</p>
  </a>
}

const key = "p1:teste:capa:1"
const btn = "inline-flex items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold rounded border border-gray-200 hover:bg-stone-100 disabled:opacity-40"
const red = "inline-flex items-center justify-center gap-2 rounded text-sm font-semibold px-3 py-2 bg-primary hover:bg-primary-dark text-white"
const fold = (s:string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()
const rank = (i:number) => String(i+1).padStart(2,"0")
const name = (i:number) => i===0 ? "Manchete" : (i+1)+".ª posição"

export default function Desk({articles,initial,matched}:{articles:Article[],initial:string[],matched:number}) {
  const base:Edition = {desktop:initial, mobile:null, model:0,inserts:samples}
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
        set(recover(raw,base))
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
    const url=location.origin+location.pathname+"#capa="+encodeURIComponent(JSON.stringify({...e,desktop:e.desktop.slice(0,24),mobile:e.mobile?.slice(0,24)??null}))
    try { await navigator.clipboard.writeText(url); say("Ligação copiada · inclui os blocos e as 24 posições") }
    catch { window.prompt("Copiar ligação da prova",url) }
  }
  const compact=phone
  const [blocks,showBlocks]=useState(false)
  const [draft,edit]=useState<Insert>(blank("memoria",3))
  const [index,pick]=useState(-1)
  const modal=useRef<HTMLDialogElement>(null)
  function configure(i:number, at=3) {
    pick(i)
    edit(i<0?blank("memoria",at):e.inserts[i])
    modal.current?.showModal()
  }
  function apply(inserts:Insert[],message:string) {
    change({...e,inserts},message)
  }
  function shift(i:number,delta:number) {
    const next=e.inserts.slice()
    const j=i+delta
    if(j<0||j>=next.length)return
    next.splice(j,0,...next.splice(i,1))
    apply(next,"Ordem dos blocos alterada")
  }
  function anchor(b:Insert) {
    const n=phone&&b.phone!==-2?b.phone:b.at
    return n===-1&&(phone||e.model!==0)?3:n
  }
  function band(at:number) {
    const rows=e.inserts.map((b,i)=>({b,i})).filter(({b})=>anchor(b)===at)
    const single=compact||at===-1
    if(!rows.length) return null
    return <div className={single?"my-4 space-y-4":"my-5 flex flex-wrap gap-4 items-start justify-center"}>
      {rows.map(({b,i})=><div key={i+"-"+b.kind} className="min-w-0" style={single?undefined:{flexBasis:b.width===3?"100%":b.width===2?"calc(66.66% - 6px)":"calc(33.33% - 11px)"}}>
        {!preview&&<button className="flex items-center gap-2 text-xs text-stone-600 py-2 hover:text-primary" onClick={()=>configure(i)}><Settings2 size={15}/>Editar · {titles[b.kind]}</button>}
        <Card b={b} vertical={single||b.width===1} slot={"teste-"+i}/>
      </div>)}
    </div>
  }
  function after(at:number) {
    return <div key={at}>{band(at)}{blocks&&!preview&&<button className="w-full py-2 my-3 text-xs border border-dashed border-stone-400 text-stone-600 hover:text-primary" onClick={()=>configure(-1,at)}>+ Inserir bloco · {position(at)}</button>}</div>
  }
  const field="block mt-1 border rounded w-full p-2 text-sm bg-white"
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
          {big&&a.lead&&<p className="text-stone-600 mt-3 leading-relaxed line-clamp-4">{a.lead.replace(/\[&hellip;\]/g,"…")}</p>}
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
        {!preview&&<label className="flex items-center gap-2"><input type="checkbox" checked={!e.mobile} onChange={()=>{if(!e.mobile||confirm("Substituir a ordem do telemóvel pela do computador?")) change({...e,mobile:e.mobile?null:e.desktop.slice()},e.mobile?"Ordem comum":"Ordens separadas")}}/>Usar a mesma ordem de artigos nos dois ecrãs</label>}
        <span role="status">{notice||(!preview?"A prova mostra as primeiras 24 posições.":"")}</span>
      </div>
      <div className={preview?"":"grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)] items-start"}>
        {!preview&&<aside className="bg-white border p-4 lg:sticky lg:top-3 min-w-0">
          <div className="flex mb-4 gap-1">
            <button className={blocks?btn:red} onClick={()=>showBlocks(false)}>Artigos</button>
            <button className={blocks?red:btn} onClick={()=>showBlocks(true)}>Blocos e publicidade</button>
          </div>
          {blocks?<div>
            <button className={red+" w-full"} onClick={()=>configure(-1)}>+ Inserir bloco</button>
            <p className="text-xs text-stone-600 my-3">Os blocos mantêm o lugar quando muda a manchete. As setas ordenam blocos na mesma faixa.</p>
            <div className="max-h-72 lg:max-h-[calc(100vh-285px)] overflow-y-auto">
              {e.inserts.map((b,i)=>({b,i})).sort((a,b)=>(anchor(a.b)===-1?2:anchor(a.b))-(anchor(b.b)===-1?2:anchor(b.b))).map(({b,i})=>{
                const group=e.inserts.map((x,j)=>anchor(x)===anchor(b)?j:-1).filter(j=>j>=0)
                const n=group.indexOf(i)
                return <div className="border-t py-3" key={i}>
                  <button className="text-left text-sm font-bold block hover:text-primary break-words" onClick={()=>configure(i)}>{b.title||titles[b.kind]}</button>
                  <div className="text-xs text-stone-500 mt-1">{position(anchor(b))} · {phone?"Telemóvel":anchor(b)===-1?"Lateral":b.width+"/3"}</div>
                  <div className="flex gap-1 mt-2">
                    <button className={btn+" !p-1.5"} onClick={()=>configure(i)}>Editar</button>
                    {group.length>1&&<><button title="Antecipar bloco" className={btn+" !p-1.5"} disabled={n===0} onClick={()=>shift(i,group[n-1]-i)}><ArrowUp size={14}/></button>
                    <button title="Adiar bloco" className={btn+" !p-1.5"} disabled={n===group.length-1} onClick={()=>shift(i,group[n+1]-i)}><ArrowDown size={14}/></button></>}
                    <button className={btn+" !p-1.5"} onClick={()=>apply([...e.inserts,b],"Bloco duplicado")}>Duplicar</button>
                    <button className="text-xs ml-auto text-primary" onClick={()=>apply(e.inserts.filter((_,j)=>j!==i),"Bloco retirado")}>Retirar</button>
                  </div>
                </div>
              })}
              <button className="text-xs underline my-3" onClick={()=>apply([],"Blocos retirados")}>Retirar todos</button>
              <button className="ml-3 text-xs underline" onClick={()=>apply(samples,"Exemplos repostos")}>Repor exemplos</button>
            </div>
          </div>:<>
          <div className="flex items-center justify-between mb-3"><h2 className="font-bold text-xl">Artigos</h2><span className="text-sm text-stone-500">{visible.length} de {articles.length}</span></div>
          <div className="border flex items-center gap-2 p-2"><Search size={16}/><input aria-label="Pesquisar artigos" placeholder="Título, autor ou secção" className="min-w-0 w-full text-sm" value={q} onChange={ev=>search(ev.target.value)}/>{q&&<button aria-label="Limpar" onClick={()=>search("")}><X size={16}/></button>}</div>
          <select aria-label="Secção" className="my-2 w-full border p-2 text-sm bg-white" value={section} onChange={ev=>filter(ev.target.value)}><option value="">Todas as secções</option>{Array.from(new Set(articles.map(a=>a.section))).sort().map(s=><option key={s}>{s}</option>)}</select>
          <div className="overflow-y-auto max-h-60 lg:max-h-[calc(100vh-265px)] pr-2">
            {!visible.length&&<p className="p-3 text-sm">Sem resultados.</p>}
            {visible.map(a=>{
              const i=ids.indexOf(a.id)
              return <div key={a.id} className="py-3 border-t">
                <div className="text-[11px] text-stone-500 mb-1">{a.date.slice(5,10).split("-").reverse().join("/")} · {a.section} {i<24&&<b className="text-primary"> · Na capa {rank(i)}</b>}</div>
                <button onClick={()=>open(a)} className="text-left text-sm font-semibold leading-snug hover:text-primary">{a.title}</button>
                <div className="flex gap-1 mt-2">{[0,1,2].slice(0,ids.length).map(n=><button key={n} disabled={i===n} onClick={()=>move(a,n)} className={btn+" !py-1 !px-2 "+(n===0?"text-primary":"")}>{n===0?"Manchete":(n+1)+".ª"}</button>)}
                <button className={btn+" !py-1 !px-2"} onClick={()=>open(a)}>Mover…</button></div>
              </div>
            })}
          </div>
          <button className="mt-3 text-xs underline" onClick={()=>change({...base,inserts:e.inserts},"Ordem inicial reposta")}>Repor ordem inicial ({matched} artigos da capa actual)</button>
          </>}
        </aside>}
        <div className="min-w-0 overflow-x-auto">
          <section className={"bg-white mx-auto border p-4 "+(compact?"max-w-[390px]":"min-w-[810px] max-w-7xl lg:p-6")}>
            <div className="border-b-4 border-stone-900 pb-4 flex items-center justify-between gap-3">
              <Logo className={compact?"!w-40":"!w-56"}/>
              <span className="text-[11px] uppercase tracking-wider text-stone-500">{compact?"Prova":"Prova de primeira página"}</span>
            </div>
            {after(0)}
            {compact?list.slice(0,1).map(a=>story(a,0,"hero")):e.model===0?
              <div className="grid grid-cols-3 gap-6"><div className="col-span-2">{list.slice(0,1).map(a=>story(a,0,"hero"))}</div>
              <div className="space-y-4">{list.slice(1,3).map((a,i)=>story(a,i+1,"side"))}{band(-1)}</div></div>:
              e.model===1?list.slice(0,1).map(a=>story(a,0,"wide")):
              <div className="grid grid-cols-2 gap-6">{list.slice(0,2).map((a,i)=>story(a,i,"pair"))}</div>}
            {start<3&&<div className={compact?"mt-4 space-y-4":start===1?"mt-6 grid grid-cols-2 gap-5":"mt-6"}>{list.slice(start,3).map((a,i)=>story(a,i+start,"normal"))}</div>}
            {after(3)}
            {[3,6,9,12,15,18,21].map(n=><div key={n}>
              <div className={compact?"mt-4 space-y-4":"mt-6 grid grid-cols-3 gap-5"}>{list.slice(n,n+3).map((a,i)=>story(a,i+n,"normal"))}</div>
              {after(n+3)}
            </div>)}
          </section>
        </div>
      </div>
    </div>
    <dialog ref={modal} className="w-[94%] max-w-lg p-5 rounded backdrop:bg-black/50">
      <form className="space-y-3 text-sm" onSubmit={ev=>{
        ev.preventDefault()
        if(!valid(draft))return
        apply(index<0?[...e.inserts,draft]:e.inserts.map((b,i)=>i===index?draft:b),titles[draft.kind]+" · "+position(anchor(draft)))
        modal.current?.close()
        showBlocks(true)
      }}>
        <div className="flex items-center justify-between"><h2 className="font-bold text-2xl">{index<0?"Inserir bloco":"Editar bloco"}</h2><button type="button" aria-label="Fechar" onClick={()=>modal.current?.close()}><X/></button></div>
        <label className="block">Conteúdo<select className={field} value={draft.kind} onChange={ev=>edit({...blank(ev.target.value as Kind,draft.at,draft.width),phone:draft.phone})}>
          {Object.entries(titles).map(([v,label])=><option key={v} value={v}>{label}</option>)}
        </select></label>
        {flexible(draft.kind)&&<>
          <label className="block">Título<input className={field} required maxLength={180} value={draft.title} onChange={ev=>edit({...draft,title:ev.target.value})}/></label>
          {draft.kind!=="linha"&&<>
            <label className="block">Ligação {draft.kind==="video"?"do YouTube":""}<input className={field} type="url" required maxLength={1600} placeholder="https://" value={draft.url} onChange={ev=>edit({...draft,url:ev.target.value.trim()})}/></label>
            {draft.kind!=="video"&&<label className="block">Endereço da imagem (facultativo)<input className={field} type="url" maxLength={1600} placeholder="https://" value={draft.image} onChange={ev=>edit({...draft,image:ev.target.value.trim()})}/></label>}
            <label className="block">Texto (facultativo)<textarea className={field} maxLength={420} value={draft.text} onChange={ev=>edit({...draft,text:ev.target.value})}/></label>
          </>}
        </>}
        <label className="block">Posição no computador<select className={field} value={draft.at} onChange={ev=>edit({...draft,at:Number(ev.target.value)})}>{anchors.map(n=><option key={n} value={n}>{position(n)}</option>)}</select></label>
        {draft.at===-1?<p className="text-xs">Na Clássica fica sob a terceira notícia, à direita. Nos outros modelos fica após as três primeiras notícias.</p>:draft.at!==99&&<label className="block">Largura no computador<select className={field} value={draft.width} onChange={ev=>edit({...draft,width:Number(ev.target.value)})}><option value={3}>Faixa inteira</option><option value={2}>Dois terços</option><option value={1}>Um terço · vertical</option></select><span className="text-xs text-stone-600">Os blocos da mesma faixa partilham a largura disponível.</span></label>}
        <label className="block">Posição no telemóvel<select className={field} value={draft.phone} onChange={ev=>edit({...draft,phone:Number(ev.target.value)})}>{[-2,...anchors.filter(n=>n!==-1)].map(n=><option key={n} value={n}>{position(n)}</option>)}</select></label>
        {!valid(draft)&&<p className="text-primary text-xs">Indique um título e, quando aplicável, ligações HTTPS válidas.</p>}
        <button type="submit" className={red+" w-full disabled:opacity-50"} disabled={!valid(draft)}>{index<0?"Inserir na prova":"Aplicar alterações"}</button>
      </form>
    </dialog>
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
