"use client";
import { useState, type FormEvent } from "react";
import { issuePeriod, issuePath, type Revista, issueForDisplay } from "@/revistas/model";

const inputClass="block w-full rounded border border-gray-300 bg-white px-3 py-2 text-sm";
function nextDay(s:string,days:number) {
  const d=new Date(s+"T00:00:00Z");
  d.setUTCDate(d.getUTCDate()+days);
  return d.toISOString().slice(0,10);
}
function newDraft(issues:Revista[],cultura:boolean) {
  const latest=issues.slice().sort((a,b)=>b.number-a.number)[0];
  const from=cultura?nextDay(latest.from,14):nextDay(latest.to,1);
  return {number:latest.number+1,from,to:cultura?from:nextDay(from,6),headline:"",description:"",pdfUrl:"",coverUrl:"",pages:undefined} as Revista;
}
async function resizeCover(file:File):Promise<string> {
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15000000) throw Error("Escolha um JPEG, PNG ou WebP até 15 MB.");
  const bitmap=await createImageBitmap(file);
  try {
    const ratio=Math.min(1,440/bitmap.width,640/bitmap.height);
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio));
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio));
    const ctx=canvas.getContext("2d");
    if(!ctx) throw Error("Não foi possível preparar a capa.");
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL("image/jpeg",.78);
  } finally {bitmap.close();}
}
export function RevistaAdmin({initialIssues,cultura=false,admin="/admin/revistas"}:{initialIssues:Revista[];cultura?:boolean;admin?:string}) {
  const [issues,setIssues]=useState(initialIssues);
  const [draft,setDraft]=useState<Revista>(()=>newDraft(initialIssues,cultura));
  const [editing,setEditing]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const change=(patch:Partial<Revista>)=>{setDraft(v=>({...v,...patch}));setError("");setMessage("");};
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setError("");setMessage("");
    if(!window.confirm(editing?"Publicar a rectificação desta edição?":"Publicar esta nova edição no arquivo?"))return;
    setBusy(true);
    try {
      const response=await fetch(admin+"/publicar",{method:"POST",headers:{"Content-Type":"application/json","x-revistas-admin":"1"},body:JSON.stringify({...draft,replace:editing})});
      const data=await response.json();
      if(!response.ok||!data.issue)throw Error(data.error||"Não foi possível publicar.");
      const row={...data.issue,coverUrl:draft.coverUrl||data.issue.coverUrl} as Revista;
      setIssues(old=>[row,...old.filter(i=>i.number!==row.number)].sort((a,b)=>b.number-a.number));
      setDraft({...row,coverUrl:""});setEditing(true);
      setMessage("Edição n.º "+row.number+" publicada. O arquivo e o bloco da homepage foram actualizados.");
    } catch(e) {setError(e instanceof Error?e.message:"Não foi possível publicar.");}
    finally {setBusy(false);}
  }
  const old=issues.find(i=>i.number===draft.number);
  const preview=draft.coverUrl.startsWith("data:image/")?draft.coverUrl:old?issueForDisplay(old,cultura).coverUrl:"";
  return <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
    <section className="rounded border border-gray-200 bg-white p-4">
      <h2 className="font-serif text-xl font-bold">Edições publicadas</h2>
      <button type="button" disabled={busy} onClick={()=>{setEditing(false);setDraft(newDraft(issues,cultura));setError("");setMessage("");}} className="mt-4 w-full rounded border border-primary px-3 py-2 text-sm font-bold text-primary">+ Nova edição</button>
      {issues.map(i=><div key={i.number} className="mt-4 border-t pt-3">
        <a href={(cultura?"/cultura":"")+issuePath(i.number)} target="_blank" rel="noopener noreferrer" className="font-bold text-primary-dark hover:underline">Edição n.º {i.number}</a>
        <p className="text-sm text-stone-600">{issuePeriod(i)}</p>
        <button type="button" disabled={busy} className="mt-2 text-sm underline" onClick={()=>{setDraft({...i,coverUrl:""});setEditing(true);setError("");setMessage("");}}>Rectificar</button>
      </div>)}
    </section>
    <form onSubmit={submit} className="space-y-4 rounded border border-gray-200 bg-white p-4 sm:p-6">
      <h2 className="font-serif text-2xl font-bold">{editing?"Rectificar edição":"Nova edição"}</h2>
      <label className="block text-sm font-semibold">Número da edição<input className={inputClass} required type="number" min={1} max={999999} value={draft.number} readOnly={editing} onChange={e=>change({number:Number(e.target.value)})}/></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold">{cultura?"Data da edição":"De"}<input className={inputClass} required type="date" value={draft.from} readOnly={editing} onChange={e=>change(cultura?{from:e.target.value,to:e.target.value}:{from:e.target.value})}/></label>
        {!cultura&&<label className="block text-sm font-semibold">Até<input className={inputClass} required type="date" value={draft.to} readOnly={editing} onChange={e=>change({to:e.target.value})}/></label>}
      </div>
      <label className="block text-sm font-semibold">Endereço do PDF no WordPress<input className={inputClass} required type="url" value={draft.pdfUrl} onChange={e=>change({pdfUrl:e.target.value})}/></label>
      <label className="block text-sm font-semibold">Manchete<input className={inputClass} maxLength={160} value={draft.headline} onChange={e=>change({headline:e.target.value})}/></label>
      <label className="block text-sm font-semibold">Apresentação<textarea className={inputClass} maxLength={1200} rows={3} value={draft.description} onChange={e=>change({description:e.target.value})}/></label>
      <label className="block text-sm font-semibold">Número de páginas (opcional)<input className={inputClass} type="number" min={1} max={10000} value={draft.pages??""} onChange={e=>change({pages:e.target.value?Number(e.target.value):undefined})}/></label>
      <div className="border-t pt-4">
        <p className="text-sm text-stone-600">A capa será procurada na Biblioteca Multimédia. Se não existir, pode carregar a imagem da primeira página ou indicar o respectivo endereço.</p>
        <label className="mt-3 block text-sm font-semibold">Imagem da capa<input className={inputClass} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setBusy(true);try{change({coverUrl:await resizeCover(f)});}catch(err){setError(err instanceof Error?err.message:"Imagem inválida.");}finally{setBusy(false);}}}/></label>
        <label className="mt-3 block text-sm font-semibold">Ou endereço da capa<input className={inputClass} type="url" value={draft.coverUrl.startsWith("https:")?draft.coverUrl:""} onChange={e=>change({coverUrl:e.target.value})}/></label>
        {preview&&<img src={preview} alt="Pré-visualização da capa" className="mt-3 max-h-56 w-auto max-w-full border border-stone-200"/>}
      </div>
      {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
      {message&&<p role="status" className="text-sm font-semibold text-green-700">{message}</p>}
      <button disabled={busy} className="w-full rounded bg-primary px-4 py-3 font-semibold text-white hover:bg-primary-dark disabled:opacity-50">{busy?"A validar…":editing?"Publicar rectificação":"Publicar edição"}</button>
    </form>
  </div>;
}
