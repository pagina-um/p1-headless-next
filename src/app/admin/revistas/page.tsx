import { headers } from "next/headers";
import Link from "next/link";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { listRevistas } from "@/revistas/store";
import { RevistaAdmin } from "@/components/revistas/RevistaAdmin";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title:"Gerir revistas | PÁGINA UM",robots:{index:false,follow:false} };

export default async function AdminRevistasPage() {
  if(editorialExportAuth(await headers())!=="ok") return <p>Acesso reservado à administração.</p>;
  try {
    const issues=await listRevistas(true);
    return <main className="mx-auto max-w-5xl px-4 py-8">
      <Link href="/admin" className="text-sm font-semibold text-primary-dark hover:underline">‹ Administração da homepage</Link>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-3xl font-bold">Gerir revistas digitais</h1>
        <Link prefetch={false} href="/admin/revistas/estatisticas" className="rounded bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700">Estatísticas de leitura</Link>
      </div>
      <p className="mt-3 text-stone-600">Carregue o PDF na Biblioteca Multimédia do WordPress e cole o endereço. O arquivo mantém as edições anteriores e o bloco estático apresenta a mais recente.</p>
      <RevistaAdmin initialIssues={issues} />
    </main>;
  } catch {
    return <main className="mx-auto max-w-5xl p-4"><p>Não foi possível carregar o arquivo de revistas. Nenhuma edição foi alterada.</p><div className="mt-3 flex gap-4"><Link href="/admin">Voltar</Link><Link href="/admin/revistas/estatisticas" prefetch={false}>Estatísticas de leitura</Link></div></main>;
  }
}
