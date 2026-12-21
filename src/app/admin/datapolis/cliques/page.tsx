import { headers } from "next/headers";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { SECCOES_PROJECTOS, projectoHref } from "@/projectos/registry";
import { periods, orders, type Order } from "@/projectos/bannerStats";
import { readBannerStats } from "@/projectos/bannerStore";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Barra azul · Aparições e cliques | DATAPOLIS | PÁGINA UM",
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
const href = (days: number, order: Order) =>
  "/admin/datapolis/cliques?dias=" + days + "&ordem=" + order;
const tab =
  "rounded border border-stone-300 bg-white px-3 py-2 text-sm font-semibold hover:border-blue-800 aria-[current=page]:border-blue-800 aria-[current=page]:bg-blue-800 aria-[current=page]:text-white";

export default async function BannerReport({
  searchParams,
}: {
  searchParams: Promise<{ dias?: string; ordem?: string }>;
}) {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;
  const { dias, ordem } = await searchParams;
  const period = periods.find((p) => String(p.days) === dias) ?? periods[0];
  const order = orders.find((o) => o.id === ordem) ?? orders[0];
  const now = new Date();
  const stats = await readBannerStats(period.days, now, order.id).catch(
    () => null
  );
  const all = order.id === "total";
  const sort = (id: Order) =>
    order.id === id ? ("descending" as const) : undefined;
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
          href={href(period.days, order.id)}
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
          Aparições e cliques
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-stone-700">
          A taxa de cliques indica quantos cliques recebeu cada projecto por 100
          aparições. Compare também o número de aparições. Um só clique pode dar
          uma taxa elevada quando o projecto apareceu poucas vezes.
        </p>
      </header>
      <nav
        aria-label="Período da contagem"
        className="my-5 flex flex-wrap gap-2"
      >
        {periods.map((p) => (
          <a
            key={p.days}
            href={href(p.days, order.id)}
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
          <dl className="grid grid-cols-2 gap-4 border-y border-stone-300 py-4 sm:grid-cols-4">
            {[
              ["Aparições", number.format(stats.views)],
              ["Cliques associados", number.format(stats.matched)],
              ["Taxa de cliques", percent(stats.rate)],
              ["Todos os cliques", number.format(stats.total)],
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
            <p>
              {stats.active} de {stats.rows.length} projectos com cliques
            </p>
            <p>Consulta em {stamp.format(now)} · Lisboa</p>
          </div>
          <nav
            aria-label="Ordenar projectos"
            className="mt-6 flex flex-wrap items-center gap-2"
          >
            <span className="mr-1 text-sm font-semibold">Ordenar por</span>
            {orders.map((o) => (
              <a
                key={o.id}
                href={href(period.days, o.id)}
                aria-current={o.id === order.id ? "page" : undefined}
                className={tab}
              >
                {o.label}
              </a>
            ))}
          </nav>
          <p className="my-3 text-sm leading-relaxed text-stone-600">
            {all
              ? "Inclui os cliques anteriores à medição das aparições. O peso de cada projecto corresponde à sua parte no total de cliques do período."
              : "A taxa usa apenas os cliques associados às aparições do período. Um traço indica que o projecto ainda não apareceu. Escolha «Todos os cliques» para consultar o histórico completo."}
          </p>
          <table className="w-full table-fixed text-left text-sm">
            <caption className="sr-only">
              Barra azul · {period.label} · {order.label}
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
                {all ? (
                  <>
                    <th
                      scope="col"
                      aria-sort="descending"
                      className="w-20 text-right sm:w-28"
                    >
                      Cliques
                    </th>
                    <th scope="col" className="w-20 text-right sm:w-56">
                      Peso no total
                    </th>
                  </>
                ) : (
                  <>
                    <th
                      scope="col"
                      className="w-[22%] text-right text-xs sm:w-28 sm:text-sm"
                      aria-sort={sort("aparicoes")}
                    >
                      Aparições
                    </th>
                    <th
                      scope="col"
                      className="w-[18%] text-right text-xs sm:w-28 sm:text-sm"
                      aria-sort={sort("cliques")}
                    >
                      Cliques
                      <span className="hidden sm:inline"> associados</span>
                    </th>
                    <th
                      scope="col"
                      className="w-[20%] text-right text-xs sm:w-48 sm:text-sm"
                      aria-sort={sort("taxa")}
                    >
                      Taxa<span className="hidden sm:inline"> de cliques</span>
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 tabular-nums">
              {stats.rows.map(
                ({ project, clicks, rank, share, views, matched, rate }) => {
                  const ratio = all ? share : rate;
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
                      {!all && (
                        <td className="text-right text-xs sm:text-sm">
                          {number.format(views)}
                        </td>
                      )}
                      <td className="text-right text-xs font-semibold sm:text-sm">
                        {number.format(all ? clicks : matched)}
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
            Cada destaque conta uma vez quando pelo menos metade da ligação fica
            visível num separador activo. Voltar ao topo não soma outra
            aparição. Os cliques repetidos contam e a taxa pode ultrapassar
            100%. A taxa global divide a soma dos cliques associados pela soma
            das aparições. Os períodos incluem hoje e seguem a hora de Lisboa.
            Os cliques nas 22 horas seguintes à aparição são atribuídos ao dia
            em que o destaque apareceu. «Todos os cliques» usa a data do clique.
            A ligação ao catálogo e o botão «Outro projecto» ficam de fora.
          </p>
        </>
      )}
    </main>
  );
}
