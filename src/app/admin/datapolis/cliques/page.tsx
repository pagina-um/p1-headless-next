import { headers } from "next/headers";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { SECCOES_PROJECTOS, projectoHref } from "@/projectos/registry";
import { periods } from "@/projectos/bannerStats";
import { readBannerStats } from "@/projectos/bannerStore";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Barra azul · Cliques nos projectos | DATAPOLIS | PÁGINA UM",
  robots: { index: false, follow: false },
};

const number = new Intl.NumberFormat("pt-PT");
const percentage = new Intl.NumberFormat("pt-PT", {
  style: "percent",
  maximumFractionDigits: 2,
});
function percent(rate: number | null) {
  if (rate === null) return "–";
  return rate > 0 && rate < 0.00005 ? "<0,01%" : percentage.format(rate);
}
const stamp = new Intl.DateTimeFormat("pt-PT", {
  timeZone: "Europe/Lisbon",
  dateStyle: "short",
  timeStyle: "medium",
});
const href = (days: number) =>
  "/admin/datapolis/cliques?dias=" + days;
const tab =
  "rounded border border-stone-300 bg-white px-3 py-2 text-sm font-semibold hover:border-blue-800 aria-[current=page]:border-blue-800 aria-[current=page]:bg-blue-800 aria-[current=page]:text-white";

export default async function BannerReport({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string; ordem?: string }>;
}) {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;
  const { dias } = await searchParams;
  const period = periods.find((p) => String(p.days) === dias) ?? periods[0];
  const now = new Date();
  const stats = await readBannerStats(period.days, now).catch(
    () => null
  );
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
          DataPolis · Barra azul
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold md:text-5xl">
          Cliques nos projectos
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
          Cada clique na ligação de um projecto da barra azul conta uma vez.
          O peso de cada projecto corresponde à sua parte no total de cliques do período.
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
            className={tab}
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
          {stats.partial && <p role="alert" className="mb-3 border-l-4 border-amber-600 p-3">
            Consulta parcial. O histórico anterior à mudança de contador está indisponível.
          </p>}
          <dl className="grid grid-cols-2 gap-4 border-y border-stone-300 py-4">
            {[
              ["Cliques", number.format(stats.total)],
              ["Projectos com cliques", number.format(stats.active) + " de " + stats.rows.length],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm font-semibold text-stone-600">
                  {label}
                </dt>
                <dd className="text-2xl font-bold tabular-nums text-blue-900">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-2 flex flex-wrap justify-between gap-1 text-xs text-stone-600">
            <p>Consulta em {stamp.format(now)} · Lisboa</p>
          </div>
          <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">
              Barra azul · {period.label} · Cliques
            </caption>
            <thead className="border-b-2 border-stone-500">
              <tr>
                <th
                  scope="col"
                  className="hidden w-10 py-3 text-center sm:table-cell"
                >
                  <span className="sr-only">Posição</span>
                  <span aria-hidden>#</span>
                </th>
                <th scope="col" className="py-3 sm:px-2">
                  Projecto
                </th>
                <th scope="col" aria-sort="descending" className="w-20 text-right sm:w-28">Cliques</th>
                <th scope="col" className="w-20 text-right sm:w-56">Peso no total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 tabular-nums">
              {stats.rows.map(
                ({ project, clicks, rank, share }) => {
                  const ratio = share;
                  return (
                    <tr key={project.slug} className="hover:bg-blue-50">
                      <td className="hidden text-center text-stone-500 sm:table-cell">
                        {rank ?? "–"}
                      </td>
                      <th
                        scope="row"
                        className="break-words py-3 pr-1 text-xs font-semibold leading-snug sm:px-2 sm:text-sm"
                      >
                        <a
                          className="hover:underline"
                          href={projectoHref(project)}
                        >
                          {project.title}
                        </a>
                        {project.seccao && (
                          <span className="mt-0.5 block text-xs font-normal text-stone-600">
                            {SECCOES_PROJECTOS[project.seccao].title}
                          </span>
                        )}
                      </th>
                      <td className="text-right text-xs font-semibold sm:text-sm">
                        {number.format(clicks)}
                      </td>
                      <td className="text-right text-xs font-bold text-blue-900 sm:text-sm">
                        <div className="flex items-center justify-end gap-2">
                          {ratio !== null && (
                            <div
                              aria-hidden
                              className="ml-6 hidden h-2 flex-1 overflow-hidden rounded-full bg-stone-200 sm:block"
                            >
                              <div
                                className="h-full rounded-full bg-blue-700"
                                style={{
                                  width: Math.min(100, ratio * 100) + "%",
                                }}
                              />
                            </div>
                          )}
                          <span className="sm:w-20">{percent(ratio)}</span>
                        </div>
                      </td>
                    </tr>
                  );
                }
              )}
            </tbody>
          </table>
          <p className="mt-5 border-t border-stone-300 pt-3 text-xs leading-relaxed text-stone-600">
            A contagem segue a hora de Lisboa. Os cliques repetidos contam.
            A ligação ao catálogo e o botão «Outro projecto» ficam de fora.
            A recolha sofreu uma interrupção em 27 de Dezembro de 2026 a partir das 10h51.
          </p>
        </>
      )}
    </main>
  );
}
