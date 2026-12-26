"use client";
import { useState } from "react";
import { ArchiveManager } from "./ArchiveManager";
import type { Desk } from "@/memoria/model";

async function request<T>(body:object): Promise<T> {
  const response = await fetch("/admin-memoria/dados",{
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body),
  });
  const result = await response.json().catch(()=>null);
  if (!response.ok || !result) throw new Error(result?.error || "Pedido falhou. Verifique a sessão.");
  return result;
}
export function Editor({initial}:{initial:Desk}) {
  const [desk,setDesk] = useState(initial);
  const [busy,wait] = useState(false);
  const [message,tell] = useState("");
  async function run(task:()=>Promise<string>) {
    wait(true); tell("A trabalhar…");
    try {tell(await task())} catch(e){tell(e instanceof Error?e.message:"Erro no pedido.")}
    finally {wait(false)}
  }
  return <main className="mx-auto max-w-7xl px-4 py-8">
    <div className="flex flex-wrap justify-between items-center gap-3">
      <h1 className="font-serif font-bold text-4xl">Memória</h1>
      <a className="underline" href="/memoria" target="_blank" rel="noopener">Página pública ↗</a>
    </div>
    <p className="my-3">A capa roda entre os dossiers com artigos publicados.</p>
    <div role="status" className="sticky top-0 z-10 bg-white font-semibold">{message}</div>
    <ArchiveManager desk={desk} busy={busy} request={request} run={run} update={setDesk}/>
  </main>;
}
