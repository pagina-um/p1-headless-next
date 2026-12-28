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

const dossiers = {
  "corpus": "Corpus",
  "correiomercantil": "Correio Mercantil",
  "p1podcast": "P1 PODCAST",
  "opiniao": "Opinião",
  "burla-nas-escolas": "Burla nas escolas",
  "cronica": "Crónica",
  "editorial": "Editorial",
  "desmascarar-influencers": "Desmascarar influencers",
  "geografia-das-pequenas-vergonhas": "Geografia das Pequenas Vergonhas",
  "visaodomundo": "Visão do Mundo",
  "horapolitica": "Hora Política",
  "arranhadelas": "Arranhadelas",
  "cadernodosmundos": "Caderno dos Mundos"
}
type Series = keyof typeof dossiers
const series=Object.keys(dossiers) as Series[]
const isSeries=(s:string):s is Series=>Object.prototype.hasOwnProperty.call(dossiers,s)
type Entry={title:string;date:string;author:string;kicker:string;image:string;href:string}
const feeds=new Map<string,Promise<Entry[]>>()
function readSeries(slug:Series) {
  const cached=feeds.get(slug)
  if(cached)return cached
  const request=fetch("/teste/dossiers?rubrica="+slug).then(async response=>{
    if(!response.ok)throw Error()
    const rows:Entry[]=await response.json()
    if(!rows.length)throw Error()
    return rows
  }).catch(err=>{feeds.delete(slug);throw err})
  feeds.set(slug,request)
  setTimeout(()=>{if(feeds.get(slug)===request)feeds.delete(slug)},300000)
  return request
}
function Rail({slug,count}:{slug:Series;count:number}) {
  const track=useRef<HTMLDivElement>(null)
  const [rows,fill]=useState<Entry[]>([])
  const [failed,fail]=useState(false)
  const [attempt,retry]=useState(0)
  const [edges,mark]=useState([true,false])
  const title=dossiers[slug]
  const url="https://paginaum.pt/cat/"+slug
  useEffect(()=>{
    const node=track.current!
    let alive=true
    const observer=new IntersectionObserver(events=>{
      if(!events.some(line=>line.isIntersecting))return
      observer.disconnect()
      readSeries(slug).then(items=>{if(alive)fill(items)}).catch(()=>{if(alive)fail(true)})
    },{rootMargin:"650px"})
    observer.observe(node)
    return ()=>{alive=false;observer.disconnect()}
  },[slug,attempt])
  useEffect(()=>{
    const node=track.current!
    const measure=()=>mark([node.scrollLeft<2,node.scrollLeft+node.clientWidth>=node.scrollWidth-2])
    node.addEventListener("scroll",measure)
    const resize=new ResizeObserver(measure)
    resize.observe(node)
    measure()
    return ()=>{node.removeEventListener("scroll",measure);resize.disconnect()}
  },[rows,count])
  function slide(direction:number) {
    const node=track.current!
    const w=node.firstElementChild?.getBoundingClientRect().width||0
    node.scrollBy({left:direction*(w+16),behavior:"smooth"})
  }
  return <section aria-label={title} className="border-t-2 border-stone-900 pt-3 min-w-0">
    <div className="flex items-center flex-wrap gap-2 mb-3">
      <h2 className="mr-auto text-2xl font-bold font-serif leading-tight">{title}</h2>
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-semibold text-primary">Ver tudo ↗</a>
      {rows.length>1&&<div className="flex gap-1">
        <button className={btn} aria-label={"Anterior · "+title} disabled={edges[0]} onClick={()=>slide(-1)}>←</button>
        <button className={btn} aria-label={"Seguinte · "+title} disabled={edges[1]} onClick={()=>slide(1)}>→</button>
      </div>}
    </div>
    <div ref={track} aria-label={"Percorrer "+title} role="group" tabIndex={0}
      className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-3 min-w-0 overscroll-x-contain"
      onKeyDown={ev=>{if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){ev.preventDefault();slide(ev.key==="ArrowLeft"?-1:1)}}}>
      {failed?<button className={btn} onClick={()=>{fail(false);retry(attempt+1)}}>Não foi possível carregar. Tentar de novo</button>:
        !rows.length?<div className="w-full h-40 p-4 bg-stone-50 text-sm text-stone-500">A carregar {title}…</div>:
        rows.slice(0,count).map((p,i)=><a key={p.href} href={p.href} target="_blank" rel="noopener noreferrer"
          style={{flex:"0 0 min(84%, 265px)"}} className="min-w-0 snap-start group">
          <div className="relative bg-stone-100 aspect-video overflow-hidden">
            {p.image?<img className="h-full w-full object-cover" alt="" src={p.image} loading="lazy"/>:<div className="font-serif font-bold text-xl p-4">{title}</div>}
            {slug==="p1podcast"&&<span className="absolute bottom-2 left-2 bg-stone-900 text-white text-xs px-2 py-1">▶ Podcast</span>}
          </div>
          <div className="mt-2 text-[11px] uppercase font-semibold text-primary line-clamp-2">{(slug==="opiniao"||slug==="cronica")?p.author:p.kicker||p.author}</div>
          <h3 className="font-serif text-lg leading-tight font-bold mt-1 group-hover:text-primary break-words">{p.title}</h3>
          <div className="text-xs text-stone-500 mt-2">{i+1} / {Math.min(count,rows.length)} · {p.date.split("-").reverse().join("/")}</div>
        </a>)}
    </div>
  </section>
}

const titles = {
  ...dossiers,
  memoria:"Memória", shopBrasCubas:"Correio Mercantil de Brás Cubas",
  shopPrimado:"Primado do Direito", shopValores:"Valores em vez de Ideologias",
  shopStore:"Loja PÁGINA UM", semanal:"Revista Semanal", suplemento:"Revista Cultura",
  cultura:"Suplemento Cultura", facebook:"Cultura no Facebook", dados:"DATAPOLIS",
  apoio:"Donativos", boletim:"Newsletter", chamada:"Chamada personalizada",
  anuncio:"Publicidade", video:"Vídeo do YouTube", linha:"Separador de secção"
}
type Kind = keyof typeof titles
type Insert = { count?:number; kind:Kind; at:number; phone:number; width:number; title:string; url:string; image:string; text:string }
type Edition = Ranking & { inserts:Insert[] }
const blank = (kind:Kind,at:number,width=3):Insert=>({kind,at,phone:-2,width,title:"",url:"",image:"",text:""})
const defaults=series.map((k,i)=>blank(k,[3,6,9,12,12,15,15,18,18,21,21,24,24][i]))
const samples = [...defaults,blank("memoria",3),blank("shopBrasCubas",6,1),blank("shopPrimado",6,1),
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
  return b && (b.count===undefined||[4,6,8,12].includes(b.count)) && Object.prototype.hasOwnProperty.call(titles,b.kind) && anchors.includes(b.at)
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
  if(isSeries(b.kind))return <Rail slug={b.kind} count={b.count??12}/>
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
  const [catalog,showCatalog]=useState(false)
  const [blocks,showBlocks]=useState(false)
  const [draft,edit]=useState<Insert>(blank("memoria",3))
  const [index,pick]=useState(-1)
  const modal=useRef<HTMLDialogElement>(null)
  function configure(i:number, at=3,kind:Kind="memoria") {
    pick(i)
    edit(i<0?blank(kind,at):e.inserts[i])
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
    return <div key={at}>{band(at)}{(blocks||catalog)&&!preview&&<button className="w-full py-2 my-3 text-xs border border-dashed border-stone-400 text-stone-600 hover:text-primary" onClick={()=>configure(-1,at,catalog?"corpus":"memoria")}>+ Inserir {catalog?"dossier":"bloco"} · {position(at)}</button>}</div>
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
          <div className="flex flex-wrap mb-3 gap-1">
            <button className={(blocks||catalog?btn:red)+" !px-2"} onClick={()=>{showBlocks(false);showCatalog(false)}}>Artigos</button>
            <button className={(catalog?red:btn)+" !px-2"} onClick={()=>showCatalog(true)}>Dossiers</button>
            <button className={(blocks&&!catalog?red:btn)+" !px-2"} onClick={()=>{showBlocks(true);showCatalog(false)}}>Blocos</button>
          </div>
          {catalog?<div>
            <h2 className="font-bold text-xl">Dossiers em faixa</h2>
            <p className="my-2 text-xs text-stone-600">Cada faixa vai buscar as peças ao arquivo da rubrica. Escolha a posição e o número de artigos em Editar.</p>
            <div className="overflow-y-auto max-h-80 lg:max-h-[calc(100vh-290px)]">
              {series.map((k,n)=>{
                const found=e.inserts.map((b,i)=>({b,i})).filter(({b})=>b.kind===k)
                return <div key={k} className="border-t py-2">
                  <div className="text-sm font-bold">{dossiers[k]}</div>
                  {found.map(({b,i})=><div key={i} className="flex items-center gap-2 text-xs py-1">
                    <span className="mr-auto text-stone-600">{position(anchor(b))} · {b.count??12}</span>
                    <button className="font-semibold py-1" onClick={()=>configure(i)}>Editar</button>
                    <button className="text-primary py-1" onClick={()=>apply(e.inserts.filter((_,j)=>j!==i),dossiers[k]+" · retirado")}>Retirar</button>
                  </div>)}
                  {!found.length&&<button className="text-primary text-sm py-1 font-semibold" onClick={()=>configure(-1,defaults[n].at,k)}>+ Inserir {dossiers[k]}</button>}
                </div>
              })}
            </div>
            <div className="flex justify-between pt-2 gap-2">
              <button className="text-xs underline" onClick={()=>apply([...e.inserts,...defaults.filter(d=>!e.inserts.some(b=>d.kind===b.kind))],"Dossiers repostos")}>Inserir os que faltam</button>
              <button className="text-xs underline" onClick={()=>apply(e.inserts.filter(b=>!isSeries(b.kind)),"Dossiers retirados")}>Retirar dossiers</button>
            </div>
          </div>:blocks?<div>
            <h2 className="font-bold mb-2">Blocos e publicidade</h2>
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
          {Object.entries(titles).filter(([v])=>!catalog||!isSeries(draft.kind)||isSeries(v)).map(([v,label])=><option key={v} value={v}>{label}</option>)}
        </select></label>
        {isSeries(draft.kind)&&<label className="block">Artigos na faixa horizontal<select className={field} value={draft.count??12} onChange={ev=>edit({...draft,count:Number(ev.target.value)})}>{[4,6,8,12].map(n=><option key={n} value={n}>Até {n} artigos</option>)}</select></label>}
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

import type { Block, StoryBlock } from "@/types"
import type { StoryPost } from "@/services/wp-graphql"
import { NewsStoryCommon } from "@/components/blocks/NewsStory/NewsStoryCommon"
import { twMerge } from "tailwind-merge"
import { order } from "./model"

import { createPortal } from "react-dom"
type Unit={uid:string;source:number;card?:Insert;x:number;w:number;h:number;heading?:string;hide?:string}
type CoverText = {title:string;antetitulo:string;chamadaDestaque:string;chamadaManchete:string}
type LayoutState = { copy?:Record<string,CoverText>; stories:string[]; units:Unit[]; sequence:string[]; mobile:string[]|null }
const pickKind=(b:Block):Kind=>{
  if(b.blockType==="category")return series.find(k=>fold(dossiers[k]).replace(/[^a-z0-9]/g,"")===fold(b.wpCategoryName).replace(/[^a-z0-9]/g,""))||"corpus"
  if(b.blockType==="story")return "linha"
  const k=b.type.replace(/Vertical|Horizontal/g,"")
  if(Object.prototype.hasOwnProperty.call(titles,k))return k as Kind
  const types:Record<string,Kind>={revistaSemanal:"semanal",revistaCultura:"suplemento",videoDestaque:"video",culturaBanner:"cultura",donation:"apoio",newsletter:"boletim",culturaFacebook:"facebook",bookPresale:"shopBrasCubas",bookPresalePrimado:"shopPrimado",bookPresaleValores:"shopValores"}
  return types[k]||"chamada"
}
function heightFor(k:Kind,w:number){
  if(isSeries(k))return 7
  if(k==="linha")return 2
  if(k==="anuncio"||k==="chamada"||k==="video")return 8
  if(k==="memoria")return w<=4?7:5
  if(k==="cultura"||k==="facebook")return 2
  if(k.startsWith("shop"))return w<=4?6:3
  return k==="semanal"||k==="suplemento"?5:3
}
function afterId(list:string[],uid:string,after:string){
  const next=list.filter(id=>id!==uid)
  next.splice(after===""?0:next.indexOf(after)+1,0,uid)
  return next
}
function positions(items:Unit[]){
  const bottom=Array(10).fill(0) as number[]
  const result=new Map<string,number>()
  let last=0
  for(const item of items){
    if(item.hide==="desktop")continue
    const y=Math.max(last,...bottom.slice(item.x,item.x+item.w))
    result.set(item.uid,y)
    bottom.fill(y+item.h,item.x,item.x+item.w)
    last=y
  }
  return result
}
const dropModes=["before","swap","after"] as const
type DropMode=typeof dropModes[number]
const dropLabel={before:"Antes",swap:"Trocar",after:"Depois"}
function moveOnCover(state:LayoutState,from:string,to:string,mode:DropMode,phone:boolean):LayoutState{
  const ids=phone?state.sequence:state.units.map(u=>u.uid)
  if(from===to||!ids.includes(from)||!ids.includes(to))return state
  const next=ids.filter(id=>id!==from)
  if(mode==="swap"){
    next.splice(next.indexOf(to),1,from)
    next.splice(ids.indexOf(from),0,to)
  }else next.splice(next.indexOf(to)+(mode==="after"?1:0),0,from)
  if(phone)return {...state,sequence:next}
  const items=new Map(state.units.map(u=>[u.uid,u]))
  const source=items.get(from)!,target=items.get(to)!
  const units=next.map(id=>{
    const item=items.get(id)!
    if(mode==="swap"&&(id===from||id===to)){
      const other=id===from?target:source
      return {...item,x:other.x,w:other.w}
    }
    if(id===from)return {...item,x:Math.min(target.x,10-item.w)}
    return item
  })
  return {...state,units}
}
function Frame({children,phone}:{children:React.ReactNode;phone:boolean}){
  const [body,mount]=useState<HTMLElement|null>(null)
  return <div className="overflow-auto bg-stone-200" style={{height:"calc(100dvh - 60px)"}}>
    <iframe data-cover="" title={phone?"Pré-visualização móvel":"Pré-visualização de computador"} className="mx-auto bg-white h-full border-0" style={{width:phone?390:1320,maxWidth:phone?"100%":"none"}}
      onLoad={ev=>{
        const doc=ev.currentTarget.contentDocument
        if(!doc)return
        doc.documentElement.lang="pt"
        doc.body.className=document.body.className
        document.querySelectorAll('link[rel="stylesheet"],style').forEach(el=>doc.head.appendChild(el.cloneNode(true)))
        mount(doc.body)
      }} srcDoc="<!doctype html><html><head></head><body></body></html>"/>
    {body&&createPortal(children,body)}
  </div>
}

type ReplicaProps = { articles:Article[]; posts:Record<string,StoryPost>; blocks:Block[];
  parts:React.ReactNode[]; mast:React.ReactNode; foot:React.ReactNode; stamp:string }
function storyId(b:StoryBlock){return b.historiaSlug?"historia:"+b.historiaSlug:String(b.databaseId)}
const words:Record<string,string>={
  newsletter:"Newsletter",podcast:"Podcast",donation:"Donativos",accountsCounter:"Contador de contas",
  bookPresale:"Correio Mercantil de Brás Cubas",bookPresalePrimado:"Primado do Direito",
  bookPresaleValores:"Valores em vez de Ideologias",culturaBanner:"Suplemento Cultura",
  memoriaVertical:"Memória · vertical",memoriaHorizontal:"Memória · horizontal",
  culturaFacebook:"Cultura · Facebook",projecto:"Projecto",historias:"Histórias",
  revistaSemanal:"Revista Semanal",revistaCultura:"Revista Cultura",videoDestaque:"Vídeo em destaque"
}
function labelOf(b:Block){
  if(b.blockType==="category")return b.wpCategoryName
  if(b.blockType==="story")return b.title||"Artigo"
  const k=b.type.replace(/Horizontal|Vertical/g,"") as Kind
  return words[b.type]||titles[k]||b.title||b.type
}
export function Replica({articles,posts,blocks,parts,mast,foot,stamp}:ReplicaProps) {
  const visual=blocks.slice().sort((a,b)=>a.gridPosition.y-b.gridPosition.y||a.gridPosition.x-b.gridPosition.x)
  const fixedSlots=blocks.filter((b):b is StoryBlock=>b.blockType==="story")
  
  const regular=fixedSlots.map(storyId)
  const pool=order(regular,articles.map(a=>a.id))
  const base:LayoutState={stories:pool,mobile:null,sequence:blocks.map(b=>b.uId),units:visual.map(b=>({uid:b.uId,source:blocks.indexOf(b),x:b.gridPosition.x,w:b.gridPosition.width,h:b.gridPosition.height}))}
  const [work,write]=useState(base)
  const [undo,history]=useState<LayoutState[]>([])
  const [original,compare]=useState(false)
  const [templates,switchView]=useState(false)
  const [small,screen]=useState(false)
  const [device,selectDevice]=useState(false)
  const [notice,report]=useState("")
  const [section,tab]=useState(0)
  const [query,filter]=useState("")
  const panel=useRef<HTMLDialogElement>(null)
  const articleDialog=useRef<HTMLDialogElement>(null)
  const [article,setArticle]=useState<{id:string;text:CoverText}|null>(null)
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>report(""),4000)
    return ()=>clearTimeout(timer)
  },[notice])
  const keyName="p1:prova:3:"+base.sequence.join("-")
  const shown=original?base:work
  const byId=new Map(articles.map(a=>[a.id,a]))
  const slotMap=new Map(fixedSlots.map(b=>[b.uId,b]))
  const desktopIds=(state:LayoutState)=>state.units.map(u=>u.uid).filter(id=>slotMap.has(id))
  const desktopOrder=desktopIds(work)
  const idsInView=device?work.sequence.filter(id=>slotMap.has(id)):desktopOrder.join("|")===desktopIds(base).join("|")?fixedSlots.map(b=>b.uId):desktopOrder
  const slots=idsInView.map(id=>slotMap.get(id)!)
  const assigned=device&&work.mobile?work.mobile:work.stories
  const current=[...slots.map(b=>assigned[fixedSlots.indexOf(b)]),...assigned.slice(slots.length)]
  useEffect(()=>{
    const mq=window.matchMedia("(max-width: 1023px)")
    const update=()=>{screen(mq.matches);selectDevice(mq.matches)}
    update()
    mq.addEventListener("change",update)
    if(location.hash.startsWith("#capa="))switchView(true)
    else {
      restoreLocal(true)
      if(new URLSearchParams(location.search).get("editar")==="1")mark(true)
    }
    return ()=>mq.removeEventListener("change",update)
  },[])
  const [picked,choose]=useState<Unit|null>(null)
  const [draft,edit]=useState<Insert>(blank("memoria",3))
  const [native,keep]=useState(false)
  const [dest,moveTo]=useState("")
  const [phoneDest,mobileTo]=useState("")
  const [follow,linkPosition]=useState(false)
  const [markers,mark]=useState(false)
  const form=useRef<HTMLDialogElement>(null)
  const field="block mt-1 border rounded w-full p-2 text-sm bg-white"
  const mobileView=device
  const getBlock=(u:Unit)=>blocks[u.source]
  const isArticle=(u:Unit)=>u.source>=0&&getBlock(u).blockType==="story"
  const kindOf=(u:Unit)=>u.card?.kind||pickKind(getBlock(u))
  function nameOf(u:Unit){
    if(isArticle(u)){
      const b=getBlock(u) as StoryBlock
      return (slots.indexOf(b)+1)+". "+(work.copy?.[current[slots.indexOf(b)]]?.title||byId.get(current[slots.indexOf(b)])?.title||"Artigo").slice(0,55)
    }
    return u.heading||u.card?.title||(u.card?titles[u.card.kind]:labelOf(getBlock(u)))
  }
  const editing=picked&&work.units.some(x=>x.uid===picked.uid)
  const ordered=work.sequence.map(id=>work.units.find(b=>b.uid===id)!)

  const layout=positions(shown.units)
  const originalGeometry=(data:LayoutState)=>data.units.length===base.units.length&&data.units.every((u,i)=>{
    const p=base.units[i]
    return p.uid===u.uid&&p.w===u.w&&p.x===u.x&&p.h===u.h&&u.hide!=="desktop"
  })
  const exact=originalGeometry(shown)
  function openUnit(u?:Unit,duplicate=false){
    const target=u||work.units.find(x=>x.uid===slots[2]?.uId)
    const k=u?kindOf(u):section===1?"corpus":"memoria"
    const cell=u||{uid:"",source:-1,x:0,w:10,h:heightFor(k,10)}
    const item={...cell,uid:!u||duplicate?crypto.randomUUID():cell.uid}
    choose(item)
    keep(!cell.card&&cell.source>=0)
    edit(cell.card||blank(k,3))
    const previous=(items:Unit[])=>items[items.findIndex(v=>v.uid===target?.uid)-(u&&!duplicate?1:0)]?.uid||""
    moveTo(previous(work.units));mobileTo(previous(ordered));linkPosition(!u||duplicate)
    form.current?.showModal()
    if(form.current)form.current.scrollTop=0
  }
  const [focusId,focus]=useState("")
  function showPage(){
    compare(false);form.current?.close();panel.current?.close()
    const uid=focusId
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const doc=document.querySelector("iframe[data-cover]")?.ownerDocument||document
      const inner=doc.querySelector<HTMLIFrameElement>("iframe[data-cover]")?.contentDocument||doc
      if(uid)inner.getElementById("slot-"+uid)?.scrollIntoView({block:"center"})
    }))
  }
  function applyUnit(){
    if(!picked||(!native&&!valid(draft)))return
    const saved={...picked,card:native?undefined:draft,h:picked.h+(picked.heading&&!work.units.find(x=>x.uid===picked.uid)?.heading&&picked.h<40?1:0)}
    const units=work.units.filter(u=>u.uid!==saved.uid)
    units.splice(dest===""?0:units.findIndex(u=>u.uid===dest)+1,0,saved)
    const sequence=afterId(work.sequence,saved.uid,follow?dest:phoneDest)
    commit({...work,units,sequence},nameOf(saved)+" · alterações aplicadas")
    focus(saved.uid);tab(isSeries(kindOf(saved))?1:2)
    if(saved.hide==="phone")selectDevice(false)
    if(saved.hide==="desktop")selectDevice(true)
    form.current?.close()
    if(!panel.current?.open)requestAnimationFrame(()=>document.getElementById("slot-"+saved.uid)?.scrollIntoView({block:"center"}))
  }
  function drop(u:Unit){
    commit({...work,units:work.units.filter(x=>x.uid!==u.uid),sequence:work.sequence.filter(x=>x!==u.uid)},nameOf(u)+" · retirado. Pode anular.")
    focus("")
  }
  function cellBody(u:Unit){
    if(isArticle(u))return renderStory(getBlock(u) as StoryBlock)
    const content=u.card?<Card b={u.card} vertical={device||u.w<=4} slot={u.uid}/>:parts[u.source]
    if(!u.heading)return content
    return <div className="flex flex-col h-full"><h2 className="text-xl font-bold mb-2">{u.heading}</h2><div className="min-h-0 flex-1">{content}</div></div>
  }

  function commit(next:LayoutState,msg:string){
    history([...undo.slice(-29),work]);write(next);compare(false);report(msg)
  }
  function changeStory(id:string,n:number,swap:boolean){
    const view=place(current,id,n,swap)
    const changed=[...fixedSlots.map(b=>view[slots.indexOf(b)]),...view.slice(slots.length)]
    focus(slots[n].uId)
    commit(device?{...work,mobile:changed}:{...work,stories:changed},device?"Ordem móvel alterada":"Ordem alterada")
  }
  function restoreLocal(automatic=false){
    try{
      const data:LayoutState=JSON.parse(localStorage.getItem(keyName)||"null")
      if(!data||!Array.isArray(data.stories)||!Array.isArray(data.sequence)||!Array.isArray(data.units)||
        data.units.length!==data.sequence.length||new Set(data.sequence).size!==data.units.length||
        !data.units.every(u=>data.sequence.includes(u.uid)&&Number.isInteger(u.source)&&u.source>=-1&&u.source<blocks.length&&
          (u.card?valid(u.card):u.source>=0)&&u.x>=0&&u.w>0&&u.x+u.w<=10&&u.h>0&&u.h<=40)||
        !slots.every(b=>data.units.some(u=>u.uid===b.uId&&u.source===blocks.indexOf(b))))throw Error()
      const next:LayoutState={stories:order(data.stories,pool),mobile:data.mobile?order(data.mobile,pool):null,sequence:data.sequence,units:data.units}
      if(data.copy){
        for(const [id,t] of Object.entries(data.copy)){
          if(!pool.includes(id)||![t.title,t.antetitulo,t.chamadaDestaque,t.chamadaManchete].every(v=>typeof v==="string"))throw Error()
        }
        next.copy=data.copy
      }
      if(automatic){write(next);report("Ensaio guardado recuperado")}else commit(next,"Ensaio recuperado")
    }catch{if(!automatic)report("Sem ensaio compatível neste navegador.")}
  }
  function remember(){
    try{localStorage.setItem(keyName,JSON.stringify(work));report("Ensaio guardado neste navegador")}
    catch{report("Não foi possível guardar.")}
  }
  function revert(){
    if(!undo.length)return
    write(undo[undo.length-1]);history(undo.slice(0,-1));compare(false);report("Alteração anulada")
  }
  function openArticle(id:string){
    const src=slots.find(b=>storyId(b)===id)
    const a=byId.get(id)
    const f=posts[id]?.postFields as {antetitulo?:string|null;chamadaDestaque?:string|null;chamadaManchete?:string|null}|undefined
    const text=work.copy?.[id]??{
      title:src?.title||a?.title||"",
      antetitulo:src?.antetitulo??f?.antetitulo??"",
      chamadaDestaque:src?.chamadaDestaque??f?.chamadaDestaque??"",
      chamadaManchete:src?.chamadaManchete??f?.chamadaManchete??a?.lead??""
    }
    setArticle({id,text})
    articleDialog.current?.showModal()
  }
  function applyArticle(reset=false){
    if(!article)return
    const copy={...work.copy}
    if(reset)delete copy[article.id]
    else copy[article.id]={...article.text,title:article.text.title.trim()}
    const next:LayoutState={...work,copy}
    if(!Object.keys(copy).length)delete next.copy
    commit(next,reset?"Texto original reposto":"Chamada alterada na capa")
    articleDialog.current?.close()
  }
  function renderStory(b:StoryBlock){
    const id=(device&&shown.mobile?shown.mobile:shown.stories)[fixedSlots.indexOf(b)]
    const source=slots.find(item=>storyId(item)===id)
    const post=posts[id]
    const story=source===b?b:{...b,title:source?.title,antetitulo:source?.antetitulo,
      chamadaManchete:source?.chamadaManchete,chamadaDestaque:source?.chamadaDestaque,
      objectPosition:source?.objectPosition??"center",antetituloColor:source?.antetituloColor,
      postId:post?.id||id,databaseId:post?.databaseId||0,historiaSlug:source?.historiaSlug}
    const news=<NewsStoryCommon story={shown.copy?.[id]?{...story,...shown.copy[id]}:story} data={post?{post}:undefined} error={undefined} isAdmin={false}/>
    if(!markers||original)return news
    const pos=slots.indexOf(b)
    return <div className="flex flex-col h-full">
      <div role="group" aria-label={"Artigo "+(pos+1)} className="flex flex-wrap gap-1 items-center bg-stone-100 p-1 mb-1 text-xs font-semibold rounded">
        {handle(b.uId)}<span className="px-1">{rank(pos)}</span>
        <button className="rounded px-2 py-2 bg-stone-900 text-white" onClick={()=>openArticle(id)}>Editar</button>
        {["Manchete","2.ª","3.ª"].slice(0,slots.length).map((label,n)=>
          <button key={n} className="bg-white border rounded px-2 py-2 hover:border-primary disabled:bg-primary disabled:text-white" disabled={pos===n}
            title={pos===n?"Posição actual":"Trocar com "+(n===0?"a manchete":"a "+label+" notícia")}
            onClick={e=>{
              const doc=e.currentTarget.ownerDocument
              changeStory(id,n,true)
              requestAnimationFrame(()=>doc.getElementById("slot-"+slots[n].uId)?.scrollIntoView({block:"center"}))
            }}>{label}</button>)}
      </div>
      <div className="min-h-0 flex-1 cursor-pointer" onClickCapture={e=>{e.preventDefault();e.stopPropagation();openArticle(id)}}>{news}</div>
    </div>
  }
  const dirty=JSON.stringify(work)!==JSON.stringify(base)
  const seriesCount=shown.units.filter(u=>!isArticle(u)&&isSeries(kindOf(u))).length
  function goTemplates(){
    panel.current?.close();switchView(true);window.scrollTo(0,0)
  }
  function setEditing(active:boolean){
    compare(false)
    mark(active)
    const url=new URL(window.location.href)
    if(active)url.searchParams.set("editar","1")
    else url.searchParams.delete("editar")
    if(url.hash.startsWith("#capa="))url.hash=""
    window.history.replaceState(window.history.state,"",url)
  }
  const editingPage=markers&&!original
  const [dragging,setDragging]=useState(false)
  const [pickedMove,pickMove]=useState("")
  const [targetHint,hint]=useState<{uid:string;mode:DropMode}|null>(null)
  const cleanupMove=useRef<null|(()=>void)>(null)
  useEffect(()=>{
    pickMove("");hint(null);setDragging(false)
    return ()=>cleanupMove.current?.()
  },[editingPage,device,templates,work])
  function moveUnit(from:string,to:string,mode:DropMode){
    pickMove("");hint(null)
    if(from===to)return
    const a=work.units.find(u=>u.uid===from),b=work.units.find(u=>u.uid===to)
    if(!a||!b)return
    if(isArticle(a)&&isArticle(b)&&mode==="swap"){
      changeStory(current[idsInView.indexOf(from)],idsInView.indexOf(to),true)
      return
    }
    const next=moveOnCover(work,from,to,mode,device)
    if(JSON.stringify(next)!==JSON.stringify(work))commit(next,(device?"Telemóvel":"Computador")+(mode==="swap"?" · posições trocadas":" · posição alterada"))
  }
  function beginMove(e:React.PointerEvent<HTMLButtonElement>,uid:string){
    if(!e.isPrimary||e.button!==0)return
    cleanupMove.current?.()
    const node=e.currentTarget,doc=node.ownerDocument,win=doc.defaultView!
    const pointer=e.pointerId,x0=e.clientX,y0=e.clientY
    let x=x0,y=y0,started=false,frame=0,last=""
    let dest:{uid:string;mode:DropMode}|null=null
    node.setPointerCapture(pointer)
    function locate(){
      const cell=doc.elementFromPoint(x,y)?.closest<HTMLElement>("[data-move-id]")
      const id=cell?.dataset.moveId
      dest=null
      if(cell&&id&&id!==uid){
        const r=cell.getBoundingClientRect()
        const f=(y-r.top)/r.height
        dest={uid:id,mode:f<0.25?"before":f>0.75?"after":"swap"}
      }
      const key=dest?dest.uid+dest.mode:""
      if(key!==last){last=key;hint(dest)}
    }
    function tick(){
      const top=doc.querySelector("header")?.getBoundingClientRect().height||0
      const bottom=win.innerHeight-(win===window?80:0)
      const dy=y<top+50?-Math.min(24,(top+50-y)/3):y>bottom-60?Math.min(24,(y-bottom+60)/3):0
      const dx=x<36?-12:x>win.innerWidth-36?12:0
      if(dy||dx){win.scrollBy(dx,dy);locate()}
      frame=win.requestAnimationFrame(tick)
    }
    function track(ev:PointerEvent){
      if(ev.pointerId!==pointer)return
      x=ev.clientX;y=ev.clientY
      if(!started&&Math.hypot(x-x0,y-y0)>5){
        started=true;setDragging(true);pickMove(uid);frame=win.requestAnimationFrame(tick)
      }
      if(started)locate()
    }
    function clean(){
      win.cancelAnimationFrame(frame)
      node.removeEventListener("pointermove",track)
      node.removeEventListener("pointerup",finish)
      node.removeEventListener("lostpointercapture",cancel)
      node.removeEventListener("pointercancel",cancel)
      doc.removeEventListener("keydown",key)
      win.removeEventListener("blur",cancel)
      if(node.hasPointerCapture(pointer))node.releasePointerCapture(pointer)
      cleanupMove.current=null
    }
    function cancel(){clean();setDragging(false);pickMove("");hint(null)}
    function key(ev:KeyboardEvent){if(ev.key==="Escape")cancel()}
    function finish(ev:PointerEvent){
      if(ev.pointerId!==pointer)return
      track(ev);clean();setDragging(false)
      if(!started){pickMove(pickedMove===uid?"":uid);return}
      if(dest)moveUnit(uid,dest.uid,dest.mode)
      else {pickMove("");hint(null)}
    }
    cleanupMove.current=clean
    node.addEventListener("pointermove",track)
    node.addEventListener("pointerup",finish)
    node.addEventListener("lostpointercapture",cancel)
    node.addEventListener("pointercancel",cancel)
    doc.addEventListener("keydown",key)
    win.addEventListener("blur",cancel)
  }
  function handle(uid:string){
    return <button type="button" className="touch-none select-none cursor-grab active:cursor-grabbing bg-blue-800 text-white px-2 py-2 rounded text-xs font-bold"
      title="Arraste ou seleccione e escolha outro lugar" aria-pressed={pickedMove===uid}
      onPointerDown={e=>beginMove(e,uid)}
      onClick={e=>{if(e.detail===0)pickMove(pickedMove===uid?"":uid)}}>⠿ Arrastar</button>
  }
  const page=<>
    {mast}
    <div className="bg-stone-900 text-white">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <span className="text-xs font-bold tracking-wider uppercase">PÁGINA UM · Testes</span>
        {editingPage&&<span className="text-sm">Arraste para o centro para trocar, para cima ou para baixo para inserir.</span>}
        <div className="flex items-center flex-wrap gap-3">
          {editingPage&&<button className="text-sm underline" onClick={()=>panel.current?.showModal()}>Painel lateral</button>}
          <button type="button" className="inline-flex items-center gap-2 rounded bg-primary hover:bg-primary-dark text-white text-lg font-bold px-5 py-3 border border-white shadow" onClick={()=>setEditing(!editingPage)}>
            <Settings2 size={21} aria-hidden="true"/>{editingPage?"Sair da edição":"Administração"}
          </button>
        </div>
      </div>
    </div>
    <main className="max-w-7xl mx-auto pb-8">
      <div className={"layout grid grid-cols-1 lg:grid-cols-10 gap-4 lg:mt-4 lg:mx-4"+(markers&&!original?" lg:!auto-rows-[60px]":"")}>
        {shown.sequence.map((uid,i)=>{
          const u=shown.units.find(v=>v.uid===uid)!
          if(u.hide===(device?"phone":"desktop"))return null
          const y=exact?getBlock(u).gridPosition.y:layout.get(uid)??0
          const drop=targetHint?.uid===uid?targetHint.mode:null
          return <div key={uid} data-move-id={editingPage?uid:undefined} id={"slot-"+uid} style={{"--p1-row":(y+1)+" / span "+u.h,"--p1-col":(u.x+1)+" / span "+u.w} as React.CSSProperties}
            className={twMerge("relative col-span-1 lg:[grid-column:var(--p1-col)] lg:[grid-row:var(--p1-row)]",i===0&&"max-md:mt-4")}>
            {editingPage&&!isArticle(u)&&<div className="absolute z-30 left-1 top-1 flex gap-1 flex-wrap">{handle(uid)}<button className="bg-stone-900 text-white shadow px-2 py-2 text-xs rounded" onClick={()=>openUnit(u)}>Editar · {isSeries(kindOf(u))?"Dossier":"Bloco"}</button></div>}
            {editingPage&&pickedMove===uid&&<div className="pointer-events-none absolute inset-0 z-30 ring-4 ring-blue-700 bg-blue-500/10"/>}
            {editingPage&&pickedMove&&pickedMove!==uid&&!dragging&&<div className="absolute z-30 inset-x-0 top-12 flex flex-wrap justify-center gap-1 bg-white/95 p-1">
              {dropModes.map(m=><button key={m} className="text-xs bg-blue-800 text-white rounded p-2" onClick={()=>moveUnit(pickedMove,uid,m)}>{dropLabel[m]}</button>)}
            </div>}
            {editingPage&&drop&&<div className={"pointer-events-none absolute z-30 inset-x-0 flex justify-center items-center bg-blue-600/20 border-4 border-blue-700 "+(drop==="before"?"top-0 h-1/4":drop==="after"?"bottom-0 h-1/4":"inset-y-0")}>
              <strong className="text-sm text-white bg-blue-800 rounded px-3 py-2">{dropLabel[drop]}</strong>
            </div>}
            {cellBody(u)}
          </div>
        })}
      </div>
    </main>
    {foot}
    <div className="h-32 sm:h-16"/>
  </>
  if(templates)return <>
    {mast}
    <div className="bg-stone-900 text-white text-center text-sm p-2"><button className="underline" onClick={()=>{switchView(false);window.scrollTo(0,0)}}>← Voltar à cópia da capa</button> · Modelos alternativos</div>
    <Desk articles={articles} initial={work.stories} matched={slots.length}/>
  </>
  return <>
    {device===small?page:<Frame phone={device}>{page}</Frame>}
    <nav aria-label="Ensaio de paginação" className="fixed bottom-0 inset-x-0 z-50 bg-white border-t border-gray-300 shadow-lg">
      <div className="max-w-7xl mx-auto flex flex-wrap sm:flex-nowrap gap-1 sm:gap-2 items-center p-2 text-sm">
        <b className="hidden sm:block text-primary text-xs uppercase tracking-wide">{original?"Original":dirty?"Ensaio":"Cópia"}</b>
        <span className="hidden lg:block">{slots.length} artigos · {seriesCount} dossiers · {shown.units.length-slots.length-seriesCount} blocos</span>
        <button className={btn+" !px-1"} onClick={()=>selectDevice(!device)}>{device?"Computador":"Telemóvel"}</button>
        <div className="flex-1"/>
        {pickedMove&&editingPage?<button className={btn} onClick={()=>{cleanupMove.current?.();setDragging(false);pickMove("");hint(null)}}>Cancelar movimento</button>:<button className={btn+" hidden md:inline-flex"} onClick={goTemplates}>Modelos</button>}
        {markers&&!original&&<>
          {notice&&<div role="status" className="absolute bottom-full left-2 bg-stone-900 text-white px-3 py-2 rounded pointer-events-none">{notice}</div>}
          <button className={btn+" !px-2"} disabled={!undo.length} onClick={revert}>Anular</button>
          <button className={btn+" !px-2"} onClick={remember}>Guardar</button>
        </>}
        {!original&&<button className={btn+" !px-2"} onClick={()=>setEditing(!markers)}>{markers?"Ocultar botões":"Editar na página"}</button>}
        {dirty&&<button className={btn} onClick={()=>compare(!original)}>{original?"Ver ensaio":"Ver original"}</button>}
        <button className={red+" !px-2"} onClick={()=>{compare(false);panel.current?.showModal()}}>Editar cópia</button>
      </div>
    </nav>
    <dialog ref={articleDialog} aria-label="Editar artigo" className="m-auto rounded-lg w-[94vw] max-w-xl max-h-[90dvh] backdrop:bg-black/40 text-stone-900">
      {article&&<form className="p-5 space-y-4" onSubmit={e=>{e.preventDefault();applyArticle()}}>
        <h2 className="font-bold text-2xl">Editar artigo</h2>
        <p className="text-sm">A chamada muda nas duas vistas do ensaio. O artigo publicado fica intacto.</p>
        <label className="block">Antetítulo<input className={field} value={article.text.antetitulo} onChange={e=>setArticle({...article,text:{...article.text,antetitulo:e.target.value}})}/></label>
        <label className="block">Título<textarea className={field} rows={3} required value={article.text.title} onChange={e=>setArticle({...article,text:{...article.text,title:e.target.value}})}/></label>
        <label className="block">Chamada<textarea className={field} rows={5} value={article.text.chamadaDestaque||article.text.chamadaManchete} onChange={e=>setArticle({...article,text:{...article.text,chamadaDestaque:e.target.value,chamadaManchete:e.target.value}})}/></label>
        <div className="flex flex-wrap items-center gap-2">
          {work.copy?.[article.id]&&<button type="button" className="text-sm underline mr-auto" onClick={()=>applyArticle(true)}>Repor texto original</button>}
          <button type="button" className={btn} onClick={()=>articleDialog.current?.close()}>Cancelar</button>
          <button className={red} disabled={!article.text.title.trim()}>Aplicar na capa</button>
        </div>
      </form>}
    </dialog>
    <dialog ref={panel} className="m-0 ml-auto h-[100dvh] max-h-[100dvh] w-full max-w-xl p-0 backdrop:bg-black/30 text-stone-900">
      <header className="sticky top-0 bg-white z-10 p-4 border-b shadow-sm">
        <div className="flex items-center justify-between"><h2 className="font-bold text-2xl">Ensaio de capa</h2>
          <button className={red} onClick={showPage}>Ver capa</button></div>
        <p className="text-xs mt-1 text-stone-600">Cópia de {stamp} · Sem publicação no jornal</p>
        <div className="flex flex-wrap gap-1 my-3">
          <button className={btn+" !px-2"} onClick={revert} disabled={!undo.length}>Anular</button>
          <button className={btn+" !px-2"} onClick={()=>commit(base,"Cópia reposta")}>Repor original</button>
          <button className={btn+" !px-2"} onClick={remember}>Guardar</button>
          <button className={btn+" !px-2"} onClick={()=>restoreLocal()}>Recuperar</button>
          <button className={btn+" !px-2"} onClick={goTemplates}>Modelos</button>
        </div>
        <div role="status" className="text-xs text-primary mb-2">{notice||"As alterações ficam apenas neste navegador."}</div>
        <div className="flex gap-2">
          {["Artigos","Dossiers","Blocos"].map((item,i)=><button key={i} className={section===i?red:btn} onClick={()=>{tab(i);filter("")}}>{item}</button>)}
        </div>
        {section===0?<><div className="flex gap-2 items-center my-2">
          <button className={device?btn:red} onClick={()=>selectDevice(false)}>Computador</button>
          <button className={device?red:btn} onClick={()=>selectDevice(true)}>Telemóvel</button>
          {work.mobile&&<button className="text-xs underline" onClick={()=>commit({...work,mobile:null},"Prioridades móveis de origem")}>Voltar a ligar</button>}
        </div>
        <p className="text-xs text-stone-600">{device?"Uma alteração aqui separa a ordem móvel. Ver capa abre a prova móvel.":"Mover faz descer as outras peças. Trocar permuta os dois artigos."}</p>
        <input placeholder="Pesquisar título ou autor" aria-label="Pesquisar título ou autor" className="mt-2 border rounded w-full p-2" value={query} onChange={ev=>filter(ev.target.value)}/></>:
        <div className="flex gap-2 mt-3"><button className={red} onClick={()=>openUnit()}>+ Inserir {section===1?"dossier":"bloco"}</button>
          <button className={btn} onClick={()=>{setEditing(true);panel.current?.close()}}>Editar na página</button></div>}
      </header>
      <div className="px-4 pb-8">
      {section===0?current.map((id,i)=>{
        const source=byId.get(id)
        const a=source&&work.copy?.[id]?{...source,title:work.copy[id].title}:source
        if(!a||!fold(a.title+" "+a.author).includes(fold(query)))return null
        return <div key={id} className="py-3 border-b">
          <div className="text-xs text-stone-500">{i<slots.length?<b className="text-primary">{i===0?"Manchete":rank(i)}</b>:"Fora da capa"} · {a.author} · {a.date.slice(0,10)}</div>
          <p className="font-semibold my-1 text-sm">{a.title}</p>
          <div className="flex flex-wrap gap-1">
            {[0,1,2].map(n=><button key={n} className={btn+" !px-2 !py-1"} disabled={i===n} onClick={()=>changeStory(id,n,false)}>{n===0?"Manchete":(n+1)+".ª"}</button>)}
            {[false,true].map(swap=><select key={String(swap)} aria-label={(swap?"Trocar ":"Mover ")+a.title} className="text-sm rounded border bg-white p-1" value="" onChange={ev=>changeStory(id,Number(ev.target.value),swap)}>
              <option value="" disabled>{swap?"Trocar":"Mover"}…</option>
              {slots.map((b,n)=><option key={b.uId} value={n} disabled={i===n}>{rank(n)}</option>)}
            </select>)}
          </div>
        </div>
      }):work.units.map((u,i)=>{
        if(isArticle(u)||(section===1)!==isSeries(kindOf(u)))return null
        const targets=work.units.filter(x=>x.uid!==u.uid&&!isArticle(x)&&x.w===u.w&&x.h===u.h)
        return <div className="border-b py-3" key={u.uid}>
          <div className="text-xs text-stone-500">Posição {i+1} · coluna {u.x+1} · {u.w} × {u.h} {u.hide==="phone"?"· Só computador":u.hide==="desktop"?"· Só telemóvel":""}</div>
          <p className="font-bold">{nameOf(u)}</p>
          <div className="flex gap-2 mt-2 flex-wrap">
            <button className={red} onClick={()=>openUnit(u)}>Editar</button>
            <button className={btn} onClick={()=>openUnit(u,true)}>Duplicar</button>
            <button className={btn} onClick={()=>drop(u)}>Retirar</button>
          </div>
          {targets.length>0&&<select aria-label={"Trocar "+nameOf(u)} className="w-full bg-white text-sm border p-2 mt-2" value="" onChange={ev=>{
            const v=targets[Number(ev.target.value)]
            const swap=(a:Unit,b:Unit)=>({...b,x:a.x,w:a.w,h:a.h,uid:a.uid})
            commit({...work,units:work.units.map(x=>x===u?swap(u,v):x===v?swap(v,u):x)},"Blocos trocados")
            focus(v.uid)
          }}>
            <option value="" disabled>Trocar com…</option>
            {targets.map((x,j)=><option key={x.uid} value={j}>{nameOf(x)} · posição {work.units.indexOf(x)+1}</option>)}
          </select>}
        </div>
      })}
      </div>
    </dialog>
    <dialog ref={form} className="w-[96%] max-w-lg max-h-[92dvh] rounded p-0 backdrop:bg-black/40">
      {picked&&<form className="space-y-3 text-sm p-5" onSubmit={ev=>{ev.preventDefault();applyUnit()}}>
        <div className="flex items-start gap-2 justify-between"><h2 className="text-xl font-bold">{editing?"Editar":"Inserir"} {isSeries(draft.kind)?"dossier":"bloco"}</h2><button aria-label="Cancelar" type="button" onClick={()=>form.current?.close()}><X/></button></div>
        <label className="block">Conteúdo<select className={field} value={native?"native":draft.kind} onChange={ev=>{
          const v=ev.target.value
          if(v==="native"){keep(true);edit(blank(pickKind(getBlock(picked)),3));choose({...picked,h:getBlock(picked).gridPosition.height});return}
          const k=v as Kind
          keep(false);edit(blank(k,3));choose({...picked,h:heightFor(k,picked.w)})
        }}>
          {picked.source>=0&&<option value="native">Original · {labelOf(getBlock(picked))}</option>}
          <optgroup label="Dossiers">{series.map(k=><option key={k} value={k}>{titles[k]}</option>)}</optgroup>
          <optgroup label="Blocos e publicidade">{Object.entries(titles).filter(([k])=>!isSeries(k)).map(([k,v])=><option key={k} value={k}>{v}</option>)}</optgroup>
        </select></label>
        {native&&isSeries(draft.kind)&&<label className="block">Artigos na faixa horizontal<select className={field} value="" onChange={ev=>{keep(false);edit({...draft,count:Number(ev.target.value)});choose({...picked,h:7})}}>
          <option value="">Formato actual do jornal</option>{[4,6,8,12].map(n=><option key={n} value={n}>Até {n} artigos</option>)}</select></label>}
        {!native&&<>
        {isSeries(draft.kind)&&<label className="block">Artigos na faixa horizontal<select className={field} value={draft.count??12} onChange={ev=>edit({...draft,count:Number(ev.target.value)})}>{[4,6,8,12].map(n=><option key={n} value={n}>Até {n} artigos</option>)}</select></label>}
        {flexible(draft.kind)&&<>
          <label className="block">Título<input className={field} required maxLength={180} value={draft.title} onChange={ev=>edit({...draft,title:ev.target.value})}/></label>
          {draft.kind!=="linha"&&<>
            <label className="block">Ligação {draft.kind==="video"?"do YouTube":""}<input className={field} type="url" required maxLength={1600} placeholder="https://" value={draft.url} onChange={ev=>edit({...draft,url:ev.target.value.trim()})}/></label>
            {draft.kind!=="video"&&<label className="block">Endereço da imagem (facultativo)<input className={field} type="url" maxLength={1600} placeholder="https://" value={draft.image} onChange={ev=>edit({...draft,image:ev.target.value.trim()})}/></label>}
            <label className="block">Texto (facultativo)<textarea className={field} maxLength={420} value={draft.text} onChange={ev=>edit({...draft,text:ev.target.value})}/></label>
          </>}
        </>}

        </>}
        <label className="block">Chamada acima do conteúdo (facultativa)<input className={field} maxLength={100} value={picked.heading||""} onChange={ev=>choose({...picked,heading:ev.target.value})}/></label>
        <label className="block">Posição no computador<select className={field} value={dest} onChange={ev=>{moveTo(ev.target.value);linkPosition(true)}}>
          <option value="">Antes da manchete</option>
          {work.units.filter(u=>u.uid!==picked.uid).map((u,i)=><option key={u.uid} value={u.uid}>Após {rank(i)} · {nameOf(u)}</option>)}
        </select></label>
        <div className="grid grid-cols-2 gap-3">
          <label>Largura e coluna<select className={field} value={picked.x+"/"+picked.w} onChange={ev=>{
            const [x,w]=ev.target.value.split("/").map(Number)
            choose({...picked,x,w,h:native?picked.h:heightFor(draft.kind,w)})
          }}>
            {Array.from(new Set([...(picked.source>=0?[getBlock(picked).gridPosition.x+"/"+getBlock(picked).gridPosition.width]:[]),"0/10","0/7","7/3","0/5","5/5"])).map(v=><option key={v} value={v}>{({"0/10":"Faixa inteira","0/7":"Principal · 70%","7/3":"Lateral · 30%","0/5":"Esquerda · 50%","5/5":"Direita · 50%"} as Record<string,string>)[v]||"Original · "+v.split("/")[1]+"/10"}</option>)}
          </select></label>
          <label>Altura (linhas)<input type="number" min={1} max={40} className={field} value={picked.h||""} required onChange={ev=>choose({...picked,h:Number(ev.target.value)})}/></label>
        </div>
        <label className="block">Posição no telemóvel<select className={field} value={follow?"follow":phoneDest} onChange={ev=>{linkPosition(ev.target.value==="follow");mobileTo(ev.target.value)}}>
          <option value="follow">Seguir a alteração no computador</option><option value="">Antes da manchete</option>
          {ordered.filter(u=>u.uid!==picked.uid).map((u,i)=><option key={u.uid} value={u.uid}>Após {rank(i)} · {nameOf(u)}</option>)}
        </select></label>
        <label className="block">Mostrar em<select className={field} value={picked.hide||""} onChange={ev=>choose({...picked,hide:ev.target.value})}>
          <option value="">Ambos os ecrãs</option><option value="phone">Só computador</option><option value="desktop">Só telemóvel</option>
        </select></label>
        {!native&&!valid(draft)&&<p className="text-primary">Preencha o título e as ligações HTTPS aplicáveis.</p>}
        <div className="sticky bottom-0 bg-white pt-2 flex gap-2">
          <button type="submit" className={red+" flex-1 disabled:opacity-50"} disabled={!native&&!valid(draft)}>{editing?"Aplicar alterações":"Inserir na capa"}</button>
          <button type="button" className={btn} onClick={()=>form.current?.close()}>Cancelar</button>
        </div>
      </form>}
    </dialog>
  </>
}
