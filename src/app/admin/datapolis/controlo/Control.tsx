import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { type ComponentProps } from "react";
import Panel from "../Painel";

export default function Control({
  projects,
  reasons,
  initialQuery,
}: ComponentProps<typeof Panel>) {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 text-stone-900 sm:px-7">
      <nav
        aria-label="Navegação da administração"
        className="mb-4 flex flex-wrap gap-4 text-sm underline"
      >
        <Link href="/admin" prefetch={false}>
          Voltar à administração
        </Link>
        <Link href="/admin/datapolis" prefetch={false}>
          Central de actualizações
        </Link>
      </nav>
      <div className="flex flex-wrap items-end justify-between gap-4 border-t-4 border-teal-800 pt-4">
        <div>
          <p className="font-bold uppercase tracking-widest text-teal-800">
            DataPolis
          </p>
          <h1 className="font-serif text-3xl font-bold md:text-5xl">
            Fila em directo
          </h1>
        </div>
        {process.env.DATAPOLIS_PANEL_ORIGIN && (
          <a
            className="inline-flex items-center gap-2 rounded bg-teal-800 px-4 py-3 font-semibold text-white hover:bg-teal-900"
            href="/admin/datapolis/controlo/abrir"
            target="_blank"
            rel="noopener noreferrer"
          >
            Painel de controlo <ExternalLink size={16} aria-hidden />
          </a>
        )}
      </div>
      <p className="mt-4 max-w-3xl text-sm text-stone-600">
        Consulte os pedidos e os comprovativos do jornal. A ficha de cada
        projecto abre o histórico de verificações, as fontes e o plano de retoma
        no painel privado.
      </p>
      <Panel
        key={initialQuery}
        initialQuery={initialQuery}
        projects={projects}
        reasons={reasons}
      />
    </main>
  );
}
