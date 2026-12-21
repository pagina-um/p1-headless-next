import { headers } from "next/headers";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { SECCOES_PROJECTOS, projectoHref } from "@/projectos/registry";
import { periods } from "@/projectos/bannerStats";
import { readBannerStats } from "@/projectos/bannerStore";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Cliques na barra azul | DATAPOLIS | PÁGINA UM",
  robots: { index: false, follow: false },
};

const number = new Intl.NumberFormat("pt-PT");
const percentage = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  maximumFractionDigits: 1,
});
const stamp = new Intl.DateTimeFormat("pt-PT", {
  timeZone: "Europe/Lisbon",
  dateStyle: "short",
  timeStyle: "medium",
});
const href = (days: number) =>
  "/admin/datapolis/cliques" + (days ? "?dias=" + days : "");

export default async function BannerReport({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string }>;
}) {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;
  const { dias } = await searchParams;
  const period = periods.find((p) => String(p.days) === dias) ?? periods[0];
  const now = new Date();
  const stats = await readBannerStats(period.days, now).catch(() => null);
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 text-stone-900 sm:px-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link
          href="/admin"
          prefetch={false}
          className="underline underline-offset-4"
        >
          ‹ Administração
        </Link>
        <a
          href={href(period.days)}
          className="inline-flex items-center gap-2 rounded border border-blue-800 px-3 py-2 font-semibold text-blue-900 hover:bg-blue-50"
        >
          <RefreshCw size={15} aria-hidden /> Actualizar contagens
        </a>
      </div>
      <header className="border-t-4 border-blue-800 pt-4">
        <p className="text-sm font-bold uppercase tracking-widest text-blue-800">
          DataPolis
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold md:text-5xl">
          Cliques na barra azul
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
          Contam os cliques no título ou na chamada de cada projecto. A ligação
          ao catálogo e o botão «Outro projecto» ficam de fora. Um leitor pode
          clicar mais de uma vez.
        </p>
      </header>
      <nav
        aria-label="Período da contagem"
        className="my-5 flex flex-wrap gap-2"
      >
        {periods.map((p) => (
          <a
            key={p.days}
            href={href(p.days)}
            aria-current={p.days === period.days ? "page" : undefined}
            className="rounded border border-stone-300 bg-white px-3 py-2 text-sm font-semibold hover:border-blue-800 aria-[current=page]:border-blue-800 aria-[current=page]:bg-blue-800 aria-[current=page]:text-white"
          >
            {p.label}
          </a>
        ))}
      </nav>
      {!stats ? (
        <p role="alert" className="border-l-4 border-red-800 bg-white p-4">
          Não foi possível consultar os contadores. Tente actualizar as
          contagens.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3 border-y border-stone-300 py-4">
            <div>
              <p className="text-sm font-semibold text-stone-600">
                {period.label}
              </p>
              <p className="text-2xl font-bold tabular-nums">
                {number.format(stats.total)}{" "}
                {stats.total === 1 ? "clique" : "cliques"}
              </p>
            </div>
            <p className="text-sm">
              {stats.active} de {stats.rows.length} projectos com cliques
            </p>
            <p className="text-xs text-stone-600">
              Consulta em {stamp.format(now)} · Lisboa
            </p>
          </div>
          {stats.total === 0 && (
            <p className="mt-4 text-sm text-stone-700">
              Ainda não foram registados cliques neste período.
            </p>
          )}
          <table className="mt-4 w-full table-fixed text-left text-sm">
            <caption className="sr-only">
              Projectos por número de cliques na barra azul · {period.label}
            </caption>
            <thead className="border-b-2 border-stone-500">
              <tr>
                <th scope="col" className="w-8 py-3 text-center sm:w-12">
                  <span className="sr-only">Posição</span>
                  <span aria-hidden>#</span>
                </th>
                <th scope="col" className="px-2">
                  Projecto
                </th>
                <th
                  scope="col"
                  aria-sort="descending"
                  className="w-16 text-right sm:w-28"
                >
                  Cliques
                </th>
                <th scope="col" className="w-16 text-right sm:w-56">
                  <span className="hidden sm:inline">Peso no total</span>
                  <span className="sm:hidden">%</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 tabular-nums">
              {stats.rows.map(({ project, clicks, rank, share }) => (
                <tr key={project.slug} className="hover:bg-blue-50">
                  <td className="text-center text-stone-500">{rank ?? "–"}</td>
                  <th
                    scope="row"
                    className="break-words px-2 py-3 font-semibold leading-snug"
                  >
                    <a className="hover:underline" href={projectoHref(project)}>
                      {project.title}
                    </a>
                    {project.seccao && (
                      <span className="mt-0.5 block text-xs font-normal text-stone-600">
                        {SECCOES_PROJECTOS[project.seccao].title}
                      </span>
                    )}
                  </th>
                  <td className="text-right font-bold text-blue-900">
                    {number.format(clicks)}
                  </td>
                  <td className="text-right text-xs sm:text-sm">
                    <div className="flex items-center justify-end gap-2">
                      <div
                        aria-hidden
                        className="ml-6 hidden h-2 flex-1 overflow-hidden rounded-full bg-stone-200 sm:block"
                      >
                        <div
                          className="h-full rounded-full bg-blue-700"
                          style={{ width: share * 100 + "%" }}
                        />
                      </div>
                      <span className="sm:w-16">
                        {share > 0 && share < 0.0005
                          ? "<0,1%"
                          : percentage.format(share)}
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-5 border-t border-stone-300 pt-3 text-xs leading-relaxed text-stone-600">
            Os períodos de 7 e 30 dias incluem o dia de hoje e seguem a hora de
            Lisboa. Os totais abrangem apenas os cliques registados desde a
            activação do contador. A percentagem corresponde à parte de cada
            projecto no total de cliques do período.
          </p>
        </>
      )}
    </main>
  );
}
