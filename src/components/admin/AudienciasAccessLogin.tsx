"use client";
import { useState } from "react";
import Link from "next/link";
export default function AudienciasAccessLogin() {
  const [email,setEmail]=useState(""), [code,setCode]=useState(""), [step,setStep]=useState<"email"|"code">("email"), [busy,setBusy]=useState(false), [message,setMessage]=useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if(busy)return;
    setBusy(true); setMessage("");
    try {
      const res=await fetch("/audiencias/acesso",{method:"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json"},body:JSON.stringify({action:step==="email"?"code":"verify",email,code})});
      const data=await res.json();
      if(!res.ok||!data.ok)throw new Error(data.message||"Não foi possível concluir o pedido.");
      if(data.signedIn){window.location.replace("/audiencias");return;}
      setMessage(data.message||"Confere o teu e-mail.");
      if(step==="email")setStep("code"); else {setStep("email");setCode("");}
    } catch(error){setMessage(error instanceof Error?error.message:"Serviço indisponível.");} finally{setBusy(false);}
  }
  return <div className="mx-auto max-w-md px-4 py-12 text-stone-900">
    <Link href="/" className="text-xs font-semibold tracking-widest">PÁGINA UM</Link>
    <p className="mt-8 border-t-2 border-stone-900 pt-6 text-xs uppercase tracking-widest text-stone-500">Área reservada</p>
    <h1 className="mt-3 font-serif text-4xl font-bold">Audiência</h1>
    <p className="mt-4 text-sm leading-relaxed">Confirma o teu e-mail para entrar ou pedir acesso à direcção. O primeiro acesso depende de aprovação. Não são necessárias palavras-passe partilhadas.</p>
    <form onSubmit={submit} className="mt-6 rounded-md border bg-white p-5 shadow-sm">
      <label htmlFor="access-email" className="block text-sm">E-mail</label>
      <input id="access-email" type="email" autoComplete="email" required maxLength={254} readOnly={step==="code"} value={email} onChange={e=>setEmail(e.target.value)} className="mt-2 w-full rounded border p-3" />
      {step==="code" && <><label htmlFor="access-code" className="mt-4 block text-sm">Código recebido por e-mail (12 caracteres)</label><input id="access-code" autoComplete="one-time-code" spellCheck={false} required maxLength={32} value={code} onChange={e=>setCode(e.target.value)} className="mt-2 w-full rounded border p-3 font-mono" /></>}
      <button disabled={busy} type="submit" className="mt-5 w-full rounded bg-stone-900 p-3 text-sm font-medium text-white disabled:opacity-50">{busy?"A processar…":step==="email"?"Entrar / pedir acesso":"Confirmar código"}</button>
      {step==="code" && <button type="button" disabled={busy} onClick={()=>{setStep("email");setCode("");setMessage("");}} className="mt-3 text-sm underline">Alterar e-mail ou pedir novo código</button>}
      {message && <p role="status" className="mt-4 text-sm leading-relaxed">{message}</p>}
      <p className="mt-4 text-xs text-stone-500">O endereço de e-mail é usado exclusivamente para gerir o acesso e enviar códigos de autenticação. A sessão dura oito horas.</p>
    </form>
    <Link href="/" className="mt-6 inline-block text-sm underline">Voltar ao jornal</Link>
  </div>;
}
