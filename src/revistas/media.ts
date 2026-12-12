import "server-only";
import { WP_URL } from "@/services/config";
import { magazineMediaUrl, validCoverData } from "./model";

async function prefix(url:string, count:number, accept:string) {
  const r=await fetch(url,{
    cache:"no-store",redirect:"error",signal:AbortSignal.timeout(20000),
    headers:{Range:"bytes=0-"+(count-1),Accept:accept},
  });
  if(!r.ok||!r.body) throw new Error("Ficheiro indisponível (HTTP "+r.status+").");
  const reader=r.body.getReader();
  const result=new Uint8Array(count);
  let length=0;
  try {
    while(length<count) {
      const chunk=await reader.read();
      if(chunk.done) break;
      const bytes=chunk.value.subarray(0,count-length);
      result.set(bytes,length);length+=bytes.length;
    }
  } finally { await reader.cancel().catch(()=>{}); }
  const total=r.headers.get("content-range")?.match(/\/(\d+)$/)?.[1];
  const size=Number(total||(r.status===200?r.headers.get("content-length"):0));
  return {bytes:result.subarray(0,length), size:Number.isSafeInteger(size)&&size>0?size:undefined,
    mime:(r.headers.get("content-type")||"").split(";")[0].trim().toLowerCase()};
}
export async function verifyMagazinePdf(raw:string) {
  const url=magazineMediaUrl(raw,"pdf");
  if(!url) throw new Error("Endereço do PDF inválido.");
  const r=await prefix(url,5,"application/pdf");
  if(new TextDecoder().decode(r.bytes)!=="%PDF-" || !["application/pdf","application/octet-stream","binary/octet-stream"].includes(r.mime))
    throw new Error("O endereço não devolve um PDF válido.");
  return r.size;
}

function imageMagic(bytes:Uint8Array) {
  const ascii=new TextDecoder().decode(bytes);
  return (bytes[0]===0xff&&bytes[1]===0xd8) ||
    (bytes[0]===0x89&&ascii.slice(1,4)==="PNG") ||
    (ascii.slice(0,4)==="RIFF"&&ascii.slice(8,12)==="WEBP");
}
export async function verifyCover(raw:string) {
  if(validCoverData(raw)) {
    const buffer=Buffer.from(raw.split(",")[1],"base64");
    if(!imageMagic(buffer.subarray(0,12))) throw new Error("A imagem de capa não é válida.");
    return raw;
  }
  const url=magazineMediaUrl(raw,"image");
  if(!url) throw new Error("Endereço da capa inválido.");
  const r=await prefix(url,12,"image/*");
  if(!imageMagic(r.bytes)) throw new Error("O endereço não devolve uma imagem válida.");
  return url;
}

export async function discoverWpCover(pdfUrl:string):Promise<string> {
  // Standard WordPress PDF preview, if the media library exposes it.
  try {
    if(!WP_URL) return "";
    const path=decodeURIComponent(new URL(pdfUrl).pathname);
    const filename=path.split("/").pop()!;
    const api=new URL(WP_URL.replace(/\/+$/,"")+"/wp-json/wp/v2/media");
    api.searchParams.set("search",filename.replace(/\.pdf$/i,""));
    api.searchParams.set("mime_type","application/pdf");
    api.searchParams.set("per_page","30");
    api.searchParams.set("_fields","source_url,media_details");
    const res=await fetch(api,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(8000)});
    if(!res.ok) return "";
    const items=await res.json();
    if(!Array.isArray(items)) return "";
    for(const item of items) {
      let source="";
      try {source=decodeURIComponent(new URL(item.source_url).pathname);} catch {continue;}
      if(!source.endsWith(path)) continue;
      const sizes=item.media_details?.sizes;
      for(const size of [sizes?.large,sizes?.full,sizes?.medium_large,sizes?.medium]) {
        const u=magazineMediaUrl(size?.source_url,"image");
        if(u) {
          try {return await verifyCover(u);} catch { /* try next actual preview */ }
        }
      }
    }
  } catch { /* PDF preview is optional; the editor can supply a cover. */ }
  return "";
}
