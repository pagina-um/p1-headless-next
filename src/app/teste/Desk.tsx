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

type LayoutState = { stories:string[]; extras:string[]; mobile:string[]|null }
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
  const slots=visual.filter((b):b is StoryBlock=>b.blockType==="story")
  const other=visual.filter(b=>b.blockType!=="story")
  const regular=slots.map(storyId)
  const phoneSlots=blocks.filter((b):b is StoryBlock=>b.blockType==="story")
  const pool=order(regular,articles.map(a=>a.id))
  const base:LayoutState={stories:pool,extras:other.map(b=>b.uId),mobile:null}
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
  const keyName="p1:copia:"+stamp+":"+regular.join("-")
  const shown=original?base:work
  const byId=new Map(articles.map(a=>[a.id,a]))
  const storyAt=(state:LayoutState,b:StoryBlock)=>state.stories[slots.indexOf(b)]
  const mobileList=(state:LayoutState)=>state.mobile||order(phoneSlots.map(b=>storyAt(state,b)),state.stories)
  const current=device?mobileList(work):work.stories
  useEffect(()=>{
    const mq=window.matchMedia("(max-width: 1023px)")
    const update=()=>screen(mq.matches)
    update()
    mq.addEventListener("change",update)
    if(location.hash.startsWith("#capa="))switchView(true)
    return ()=>mq.removeEventListener("change",update)
  },[])
  function commit(next:LayoutState,msg:string){
    history([...undo.slice(-29),work]);write(next);compare(false);report(msg)
  }
  function changeStory(id:string,n:number,swap:boolean){
    const changed=place(current,id,n,swap)
    commit(device?{...work,mobile:changed}:{...work,stories:changed},device?"Ordem móvel alterada":"Ordem alterada")
  }
  function restoreLocal(){
    try{
      const data=JSON.parse(localStorage.getItem(keyName)||"null")
      if(!data||!Array.isArray(data.stories)||!Array.isArray(data.extras)||data.extras.length!==base.extras.length||
        !base.extras.every(id=>data.extras.includes(id)))throw Error()
      commit({stories:order(data.stories,pool),extras:data.extras,mobile:data.mobile?order(data.mobile,pool):null},"Ensaio recuperado")
    }catch{report("Sem ensaio compatível neste navegador.")}
  }
  function remember(){
    try{localStorage.setItem(keyName,JSON.stringify(work));report("Ensaio guardado neste navegador")}
    catch{report("Não foi possível guardar.")}
  }
  function revert(){
    if(!undo.length)return
    write(undo[undo.length-1]);history(undo.slice(0,-1));compare(false);report("Alteração anulada")
  }
  function renderStory(b:StoryBlock){
    const id=small&&shown.mobile?shown.mobile[phoneSlots.indexOf(b)]:storyAt(shown,b)
    const source=slots.find(item=>storyId(item)===id)
    const post=posts[id]
    const story=source===b?b:{...b,title:source?.title,antetitulo:source?.antetitulo,
      chamadaManchete:source?.chamadaManchete,chamadaDestaque:source?.chamadaDestaque,
      objectPosition:source?.objectPosition??"center",antetituloColor:source?.antetituloColor,
      postId:post?.id||id,databaseId:post?.databaseId||0,historiaSlug:source?.historiaSlug}
    return <NewsStoryCommon story={story} data={post?{post}:undefined} error={undefined} isAdmin={false}/>
  }
  const dirty=JSON.stringify(work)!==JSON.stringify(base)
  const seriesCount=other.filter(b=>b.blockType==="category").length
  function goTemplates(){
    panel.current?.close();switchView(true);window.scrollTo(0,0)
  }
  if(templates)return <>
    <div className="bg-stone-900 text-white text-center text-sm p-2"><button className="underline" onClick={()=>{switchView(false);window.scrollTo(0,0)}}>← Voltar à cópia da capa</button> · Modelos alternativos</div>
    <Desk articles={articles} initial={work.stories} matched={slots.length}/>
  </>
  return <>
    {mast}
    <main className="max-w-7xl mx-auto pb-8">
      <div className="layout grid grid-cols-1 lg:grid-cols-10 gap-4 lg:mt-4 lg:mx-4">
        {blocks.map((b,i)=>{
          const p=b.gridPosition
          const index=b.blockType==="story"?i:blocks.findIndex(x=>x.uId===shown.extras[base.extras.indexOf(b.uId)])
          return <div key={b.uId} style={{"--p1-row":(p.y+1)+" / span "+p.height} as React.CSSProperties}
            className={twMerge("col-span-1","lg:col-start-"+(p.x+1),"lg:col-span-"+p.width,"lg:[grid-row:var(--p1-row)]",i===0&&"max-md:mt-4")}>
            {b.blockType==="story"?renderStory(b):parts[index]}
          </div>
        })}
      </div>
    </main>
    {foot}
    <div className="h-16"/>
    <nav aria-label="Ensaio de paginação" className="fixed bottom-0 inset-x-0 z-50 bg-white border-t border-gray-300 shadow-lg">
      <div className="max-w-7xl mx-auto flex gap-2 items-center p-2 text-sm">
        <b className="text-primary text-xs uppercase tracking-wide">{original?"Original":dirty?"Ensaio":"Cópia"}</b>
        <span className="hidden lg:block">{slots.length} artigos · {seriesCount} dossiers · {other.length-seriesCount} blocos</span>
        <span className="hidden xl:block text-stone-500 text-xs">{stamp}</span>
        <div className="flex-1"/>
        <button className={btn+" hidden md:inline-flex"} onClick={goTemplates}>Modelos</button>
        {dirty&&<button className={btn} onClick={()=>compare(!original)}>{original?"Ver ensaio":"Ver original"}</button>}
        <button className={red} onClick={()=>{selectDevice(small);panel.current?.showModal()}}>Editar cópia</button>
      </div>
    </nav>
    <dialog ref={panel} className="m-0 ml-auto h-[100dvh] max-h-[100dvh] w-full max-w-xl p-0 backdrop:bg-black/30 text-stone-900">
      <header className="sticky top-0 bg-white z-10 p-4 border-b shadow-sm">
        <div className="flex items-center justify-between"><h2 className="font-bold text-2xl">Ensaio de capa</h2>
          <button className={red} onClick={()=>{compare(false);panel.current?.close()}}>Ver capa</button></div>
        <p className="text-xs mt-1 text-stone-600">Cópia de {stamp} · Sem publicação no jornal</p>
        <div className="flex flex-wrap gap-1 my-3">
          <button className={btn+" !px-2"} onClick={revert} disabled={!undo.length}>Anular</button>
          <button className={btn+" !px-2"} onClick={()=>commit(base,"Cópia reposta")}>Repor original</button>
          <button className={btn+" !px-2"} onClick={remember}>Guardar</button>
          <button className={btn+" !px-2"} onClick={restoreLocal}>Recuperar</button>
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
        <p className="text-xs text-stone-600">{device?"Uma alteração aqui separa a ordem móvel. Veja o resultado num ecrã estreito.":"Mover faz descer as outras peças. Trocar permuta os dois artigos."}</p>
        <input placeholder="Pesquisar título ou autor" aria-label="Pesquisar título ou autor" className="mt-2 border rounded w-full p-2" value={query} onChange={ev=>filter(ev.target.value)}/></>:
        <p className="text-sm mt-2">Troque conteúdos entre espaços da mesma dimensão. Os modelos alternativos permitem inserir novas faixas.</p>}
      </header>
      <div className="px-4 pb-8">
      {section===0?current.map((id,i)=>{
        const a=byId.get(id)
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
      }):other.map((slot,i)=>{
        const b=other.find(x=>x.uId===work.extras[i])!
        if((section===1)!==(b.blockType==="category"))return null
        const p=slot.gridPosition
        const targets=other.map((x,j)=>({x,j})).filter(({x,j})=>j!==i&&x.gridPosition.width===p.width&&x.gridPosition.height===p.height)
        return <div className="border-b py-3" key={slot.uId}>
          <div className="text-xs text-stone-500">Linha {p.y+1} · coluna {p.x+1} · {p.width} × {p.height}</div>
          <p className="font-bold">{labelOf(b)}</p>
          {targets.length>0&&<select aria-label={"Trocar "+labelOf(b)} className="w-full bg-white text-sm border p-2 mt-2" value="" onChange={ev=>commit({...work,extras:place(work.extras,b.uId,Number(ev.target.value),true)},"Blocos trocados")}>
            <option value="" disabled>Trocar com…</option>
            {targets.map(({x,j})=><option key={j} value={j}>{labelOf(other.find(o=>o.uId===work.extras[j])!)} · linha {x.gridPosition.y+1}</option>)}
          </select>}
        </div>
      })}
      </div>
    </dialog>
  </>
}
