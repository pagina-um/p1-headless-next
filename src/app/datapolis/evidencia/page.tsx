import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogue } from "../perguntas/dados";
import { planSchema, resolvePlan } from "../perguntas/resolver";
import { Grafico, Quadro } from "../perguntas/Prova";
import { num, showDate } from "../perguntas/modelo";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Dados da resposta | DataPolis",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Evidencia({
  searchParams,
}: {
  searchParams: Promise<{
    v?: string;
    q?: string;
    pagina?: string;
    prova?: string;
  }>;
}) {
  const params = await searchParams,
    c = await getCatalogue();
  if (
    !params.q ||
    typeof params.q !== "string" ||
    params.q.length > 4000 ||
    params.v !== c.edition
  )
    notFound();
  let validated;
  try {
    validated = planSchema.parse(
      JSON.parse(Buffer.from(params.q, "base64url").toString("utf8"))
    );
  } catch {
    notFound();
  }
  const r = await resolvePlan(validated).catch(() => null);
  if (!r)
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <p>Não foi possível reproduzir esta consulta na edição disponível.</p>
        <Link className="underline" href="/datapolis#pergunte-titulo">
          Voltar à pesquisa
        </Link>
      </main>
    );
  const stamp = r.href.split("&prova=")[1];
  if (params.prova && params.prova !== stamp)
    return (
      <main className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="font-serif text-2xl font-bold">
          Os dados de suporte mudaram
        </h1>
        <p className="my-4">
          A fonte actual já não reproduz o conjunto de valores da resposta
          inicial.
        </p>
        <a className="underline" href={r.href}>
          Consultar a nova edição
        </a>
      </main>
    );
  const citedRows =
    r.columns[0]?.[1] === "date" && r.rows.length > 3
      ? r.rows.filter((row) => r.highlight.includes(String(row[0])))
      : [];
  const pages = Math.max(1, Math.ceil(r.rows.length / 50)),
    page = Math.min(
      pages,
      Math.max(1, Number.parseInt(params.pagina ?? "1", 10) || 1)
    );
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-8">
      <Link
        className="text-sm font-bold text-[#a60012] underline"
        href="/datapolis"
      >
        ← Voltar ao DataPolis
      </Link>
      <p className="mt-6 text-sm font-semibold text-stone-600">{r.project}</p>
      <h1 className="mt-2 font-serif text-3xl font-bold sm:text-4xl">
        {r.title}
      </h1>
      <p className="my-4 max-w-4xl text-lg">{r.sentence}</p>
      {r.note && (
        <p className="mb-2 max-w-4xl text-sm text-stone-600">{r.note}</p>
      )}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <a
          className="font-semibold text-[#9d0010] underline"
          href={r.source}
          target="_blank"
          rel="noreferrer"
        >
          {r.otherSource ? "Fonte da primeira série ↗" : "Fonte dos dados ↗"}
        </a>
        {r.otherSource && (
          <a
            className="font-semibold text-[#9d0010] underline"
            href={r.otherSource}
            target="_blank"
            rel="noreferrer"
          >
            Fonte de {r.otherTitle} ↗
          </a>
        )}
        <a
          className="font-semibold text-[#9d0010] underline"
          href={r.projectHref}
        >
          Abrir o projecto ↗
        </a>
        <span>Consulta de {showDate(r.date)}</span>
        <span title={stamp}>Referência dos dados · {stamp.slice(0, 12)}</span>
      </div>
      {r.points.length > 1 && (
        <Grafico
          title={r.title}
          unit={r.unit}
          points={r.points}
          highlight={r.highlight}
        />
      )}
      {citedRows.length > 0 && citedRows.length < r.rows.length && (
        <section>
          <h2 className="mb-2 mt-6 font-serif text-xl font-bold">
            Valores citados na resposta
          </h2>
          <Quadro columns={r.columns} rows={citedRows} />
        </section>
      )}
      <h2 className="mb-2 mt-7 font-serif text-xl font-bold">
        Tabela de suporte
      </h2>
      <p className="mb-3 text-sm text-stone-600">
        {num(r.rows.length)} {r.rows.length === 1 ? "registo" : "registos"}
        {pages > 1 && " · Página " + page + " de " + pages}
      </p>
      <Quadro
        columns={r.columns}
        rows={r.rows.slice((page - 1) * 50, page * 50)}
      />
      {pages > 1 && (
        <nav
          aria-label="Páginas da tabela"
          className="mt-5 flex gap-6 text-sm font-semibold text-[#9d0010]"
        >
          {page > 1 && (
            <a className="underline" href={r.href + "&pagina=" + (page - 1)}>
              ← Anterior
            </a>
          )}
          {page < pages && (
            <a className="underline" href={r.href + "&pagina=" + (page + 1)}>
              Seguinte →
            </a>
          )}
        </nav>
      )}
    </main>
  );
}
