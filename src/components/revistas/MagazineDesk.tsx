import { deskAuth, deskConfig, type Desk } from "@/revistas/desk";
import { headers } from "next/headers";
import Link from "next/link";

import { listRevistas } from "@/revistas/store";
import { RevistaAdmin } from "@/components/revistas/RevistaAdmin";

export async function MagazineDesk({ desk }: { desk: Desk }) {
  const { home, admin, stats, cultura } = deskConfig(desk);
  if (deskAuth(await headers(), desk) !== "ok")
    return <p>Acesso reservado à administração.</p>;
  try {
    const issues = await listRevistas(true, cultura);
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link
          href={home}
          className="text-sm font-semibold text-primary-dark hover:underline"
        >
          ‹ Administração {desk === "cultura" ? "da Cultura" : "da homepage"}
        </Link>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="font-serif text-3xl font-bold">
            Gerir revistas digitais
          </h1>
          <Link href={home + "/exportacao-editorial"} prefetch={false} className="text-sm font-bold text-primary-dark underline">
            Exportação editorial
          </Link>
          {desk !== "cultura" && (
            <Link
              prefetch={false}
              className="text-sm font-bold text-primary-dark underline"
              href={cultura ? "/admin/revistas" : "/admin/revistas/cultura"}
            >
              {cultura ? "Gerir Revista Semanal" : "Gerir Suplemento Cultura"}
            </Link>
          )}
          <Link
            prefetch={false}
            href={stats}
            className="rounded bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-700"
          >
            Estatísticas de leitura
          </Link>
        </div>
        <p className="mt-3 text-stone-600">
          <strong>{cultura ? "Suplemento Cultura" : "Revista Semanal"}</strong> · Carregue o PDF na Biblioteca Multimédia do WordPress e cole o
          endereço. O arquivo mantém as edições anteriores e o bloco estático
          apresenta a mais recente.
        </p>
        <RevistaAdmin cultura={cultura} admin={admin} initialIssues={issues} />
      </main>
    );
  } catch {
    return (
      <main className="mx-auto max-w-5xl p-4">
        <p>
          Não foi possível carregar o arquivo de revistas. Nenhuma edição foi
          alterada.
        </p>
        <div className="mt-3 flex gap-4">
          <Link href={home}>Voltar</Link>
          <Link href={stats} prefetch={false}>
            Estatísticas de leitura
          </Link>
        </div>
      </main>
    );
  }
}
