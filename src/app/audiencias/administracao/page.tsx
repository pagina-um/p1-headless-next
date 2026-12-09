import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { accessIdentity } from "@/services/audiencias-access-store";
import { listAccessUsers } from "@/services/audiencias-access";
import AudienciasAccessAdmin from "@/components/admin/AudienciasAccessAdmin";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = { title: "Gestão de acessos | PÁGINA UM", robots: { index: false, follow: false, nocache: true } };
export default async function AccessAdminPage() {
  const identity = await accessIdentity(await headers());
  if (identity?.role !== "admin") redirect("/audiencias");
  let users;
  try { users = await listAccessUsers(); } catch { return <main className="mx-auto max-w-4xl p-8"><h1>Gestão de acessos</h1><p>Serviço temporariamente indisponível.</p></main>; }
  return <main className="mx-auto max-w-5xl px-4 py-8">
    <Link href="/audiencias" prefetch={false} className="text-sm underline">Voltar à Audiência</Link>
    <p className="mt-8 text-xs uppercase tracking-widest text-stone-500">PÁGINA UM | Administração privada</p>
    <h1 className="mt-3 font-serif text-4xl font-bold">Gestão de acessos</h1>
    <p className="mt-3 text-stone-600">Aprova pedidos confirmados por e-mail. A revogação bloqueia imediatamente novas consultas, incluindo sessões já iniciadas.</p>
    <AudienciasAccessAdmin users={users} />
  </main>;
}
