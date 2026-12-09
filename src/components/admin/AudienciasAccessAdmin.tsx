"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AccessUser } from "@/services/audiencias-access-store";
const labels = { pending: "Pendente", approved: "Autorizado", revoked: "Revogado / recusado" };
export default function AudienciasAccessAdmin({ users }: { users: AccessUser[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const [filter, setFilter] = useState<"all" | AccessUser["status"]>("all");
  async function change(email: string, status: "approved" | "revoked") {
    if (busy || !window.confirm(status === "approved" ? "Autorizar este endereço de e-mail?" : "Revogar ou recusar o acesso deste endereço?")) return;
    setBusy(true); setMessage("");
    try {
      const res = await fetch("/audiencias/administracao/alterar", { method: "POST", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, status }) });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || "Não foi possível alterar o acesso.");
      setMessage(data.notified === false ? "Acesso aprovado. A notificação por e-mail não foi entregue." : "Acesso actualizado.");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Serviço indisponível."); }
    finally { setBusy(false); }
  }
  return <section className="mt-6">
    <div className="grid gap-3 sm:grid-cols-3">{(["pending","approved","revoked"] as const).map(s => <div key={s} className="rounded border bg-white p-4"><p className="text-sm text-stone-600">{labels[s]}</p><strong className="text-3xl">{users.filter(u => u.status===s).length}</strong></div>)}</div>
    <label className="mt-6 block text-sm">Mostrar <select className="ml-2 rounded border bg-white p-2" value={filter} onChange={e => setFilter(e.target.value as typeof filter)}><option value="all">Todos</option>{(["pending","approved","revoked"] as const).map(s => <option key={s} value={s}>{labels[s]}</option>)}</select></label>
    <p role="status" className="mt-3 text-sm">{message}</p>
    <div className="mt-4 space-y-3">{users.filter(u => filter === "all" || u.status === filter).map(u => <article key={u.email} className="flex flex-col gap-3 rounded border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0"><strong className="break-all">{u.email}</strong><p className="text-sm">{labels[u.status]} · Pedido: {new Date(u.requestedAt).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon"})}</p><p className="text-xs text-stone-500">Última alteração: {new Date(u.changedAt).toLocaleString("pt-PT",{timeZone:"Europe/Lisbon"})}</p></div>
      <div className="flex flex-wrap gap-2">{u.status!=="approved" && <button type="button" disabled={busy} onClick={()=>change(u.email,"approved")} className="rounded bg-stone-900 px-4 py-2 text-sm text-white disabled:opacity-50">Autorizar</button>}{u.status!=="revoked" && <button type="button" disabled={busy} onClick={()=>change(u.email,"revoked")} className="rounded border border-stone-400 px-4 py-2 text-sm disabled:opacity-50">{u.status==="pending"?"Recusar":"Revogar"}</button>}</div>
    </article>)}</div>
    {!users.some(u=>filter==="all"||u.status===filter) && <p className="mt-4 text-stone-500">Não existem registos neste estado.</p>}
  </section>;
}
