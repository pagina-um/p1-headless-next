export const SOURCES=["homepage","arquivo","edicao","social","pesquisa","externo","directo"] as const;
export const DEVICES=["telemovel","tablet","computador","desconhecido"] as const;
export const WINDOWS=["24h","48h","7d","30d"] as const;
export type Source=typeof SOURCES[number];
export type Device=typeof DEVICES[number];
export const SOURCE_LABELS:Record<Source,string>={homepage:"Homepage",arquivo:"Arquivo",edicao:"Página da edição",social:"Redes sociais",pesquisa:"Motores de pesquisa",externo:"Outros sites",directo:"Directo / desconhecido"};
export const DEVICE_LABELS:Record<Device,string>={telemovel:"Telemóvel",tablet:"Tablet",computador:"Computador",desconhecido:"Não identificado"};
const hosts=new Set(["paginaum.pt","www.paginaum.pt"]);
const bot=/bot\b|crawler|spider|slurp|facebookexternalhit|telegrambot|preview|headless|curl\/|wget\/|python-requests|go-http-client|lighthouse|uptimerobot|monitoring|^node$|^undici$/i;
export function lisbonDay(date:Date){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Lisbon",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
  const p=(type:string)=>parts.find(x=>x.type===type)?.value||"";
  return p("year")+"-"+p("month")+"-"+p("day");
}
export function shiftDay(day:string,offset:number){
  const d=new Date(day+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10);
}
export function shouldCount(r:Request,env:string|undefined){
  if(env!=="production"||r.method!=="GET"||!hosts.has(new URL(r.url).hostname))return false;
  const h=r.headers,ua=h.get("user-agent")||"";
  if(!ua||bot.test(ua)||/^(WhatsApp|Telegram)(?:[\s\/]|$)/i.test(ua)||h.has("range")||h.has("authorization"))return false;
  if(["purpose","sec-purpose","x-purpose","x-moz"].some(k=>/prefetch|prerender|preview/i.test(h.get(k)||"")))return false;
  if(["next-router-prefetch","next-router-segment-prefetch","rsc"].some(k=>h.has(k)))return false;
  return (!h.has("sec-fetch-mode")||h.get("sec-fetch-mode")==="navigate")&&(!h.has("sec-fetch-dest")||h.get("sec-fetch-dest")==="document");
}
export function device(h:Headers):Device{
  const ua=h.get("user-agent")||"";
  if(/iPad|Tablet|Kindle|Silk\/|Android(?!.*Mobile)/i.test(ua))return "tablet";
  if(h.get("sec-ch-ua-mobile")==="?1"||/iPhone|iPod|Android.*Mobile|Windows Phone|Mobile/i.test(ua))return "telemovel";
  return /Windows NT|Macintosh|X11|Linux|CrOS/i.test(ua)?"computador":"desconhecido";
}
function hostIs(h:string,b:string){return h===b||h.endsWith("."+b);}
export function source(r:Request):Source{
  const ref=r.headers.get("referer");
  if(ref)try{
    const u=new URL(ref),h=u.hostname,path=u.pathname.replace(/\/+$/,"")||"/";
    if(hosts.has(h)){
      if (new URL(r.url).pathname.startsWith("/cultura/revistas/")) {
        if (path === "/cultura") return "homepage";
        if (path === "/cultura/revistas") return "arquivo";
        if (/^\/cultura\/revistas\/\d{1,6}$/.test(path)) return "edicao";
      }
      if(path==="/")return "homepage";
      if(path==="/revistas")return "arquivo";
      if(/^\/revistas\/\d{1,6}$/.test(path))return "edicao";
      return "directo";
    }
    if(["facebook.com","fb.com","instagram.com","x.com","twitter.com","t.co","linkedin.com","threads.net","bsky.app","reddit.com","tiktok.com","youtube.com","t.me","whatsapp.com"].some(b=>hostIs(h,b)))return "social";
    if(/^(?:[a-z0-9-]+\.)?google\.(?:com|pt|es|fr|de|co\.uk|com\.br)$/.test(h)||["bing.com","duckduckgo.com","search.yahoo.com","ecosia.org","search.brave.com"].some(b=>hostIs(h,b)))return "pesquisa";
    if(["https:","http:"].includes(u.protocol))return "externo";
  }catch{/* only aggregate categories are kept */}
  const tag=new URL(r.url).searchParams.get("origem");
  return tag==="homepage"||tag==="arquivo"||tag==="edicao"?tag:"directo";
}
export interface Stats {
  number:number;total:number;first:number|null;last:number|null;
  daily:{day:string;count:number}[];
  sources:Record<Source,number>;devices:Record<Device,number>;
  windows:Record<typeof WINDOWS[number],number>;
}
export function decodeStats(number:number,raw:unknown):Stats{
  const f:Record<string,unknown>=Object.create(null);
  if(Array.isArray(raw)){
    if(raw.length%2)throw Error("Invalid statistics");
    for(let i=0;i<raw.length;i+=2){if(typeof raw[i]!=="string")throw Error("Invalid statistics");f[raw[i]]=raw[i+1];}
  }else if(raw&&typeof raw==="object")Object.assign(f,raw);
  else if(raw!==null&&raw!==undefined)throw Error("Invalid statistics");
  const count=(k:string)=>{const v=f[k]??0,n=Number(v);if(!Number.isSafeInteger(n)||n<0)throw Error("Invalid statistics");return n;};
  const total=count("total"),first=count("first")||null,last=count("last")||null;
  const daily=Object.keys(f).filter(k=>/^day:\d{4}-\d{2}-\d{2}$/.test(k)).sort().map(k=>({day:k.slice(4),count:count(k)}));
  const sources=Object.fromEntries(SOURCES.map(k=>[k,count("source:"+k)])) as Stats["sources"];
  const devices=Object.fromEntries(DEVICES.map(k=>[k,count("device:"+k)])) as Stats["devices"];
  const windows=Object.fromEntries(WINDOWS.map(k=>[k,count("window:"+k)])) as Stats["windows"];
  if(daily.reduce((a,b)=>a+b.count,0)!==total||Object.values(sources).reduce((a,b)=>a+b,0)!==total||Object.values(devices).reduce((a,b)=>a+b,0)!==total||(total>0&&(!first||!last||last<first)))throw Error("Inconsistent statistics");
  return {number,total,first,last,daily,sources,devices,windows};
}
export function calendarCount(rows:Stats[],prefix:string){return rows.reduce((sum,s)=>sum+s.daily.filter(d=>d.day.startsWith(prefix)).reduce((a,b)=>a+b.count,0),0);}
export function dailySeries(rows:Stats[],end:string,days=30){
  const counts=new Map<string,number>();
  for(const s of rows)for(const d of s.daily)counts.set(d.day,(counts.get(d.day)||0)+d.count);
  return Array.from({length:days},(_,i)=>{const day=shiftDay(end,i-days+1);return {day,count:counts.get(day)||0};});
}
