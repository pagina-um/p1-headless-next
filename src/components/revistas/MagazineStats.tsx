import { deskAuth, deskConfig, type Desk } from "@/revistas/desk";
import { CulturaDownloads } from "@/components/revistas/CulturaDownloads";
import { headers } from "next/headers";
import Link from "next/link";

import { listRevistas } from "@/revistas/store";
import { readStatistics } from "@/revistas/analytics-store";
import {
  calendarCount,
  dailySeries,
  lisbonDay,
  SOURCES,
  DEVICES,
  SOURCE_LABELS,
  DEVICE_LABELS,
  WINDOWS,
  type Stats,
} from "@/revistas/analytics-core";
import { issuePeriod } from "@/revistas/model";
import { StatisticsRefresh } from "@/components/revistas/StatisticsRefresh";

const fmt = (n: number) => n.toLocaleString("pt-PT");
const dateTime = (n: number) =>
  new Intl.DateTimeFormat("pt-PT", {
    timeZone: "Europe/Lisbon",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(n));
function Breakdown({
  title,
  items,
  total,
}: {
  title: string;
  items: { label: string; count: number }[];
  total: number;
}) {
  return (
    <section className="min-w-0 rounded-md border border-gray-200 bg-white p-4">
      <h2 className="font-serif text-xl font-bold">{title}</h2>
      <div className="mt-4 space-y-3">
        {items.map((i) => {
          const pct = total ? (i.count * 100) / total : 0;
          return (
            <div key={i.label}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>{i.label}</span>
                <span className="shrink-0 tabular-nums">
                  {fmt(i.count)} ·{" "}
                  {pct.toLocaleString("pt-PT", { maximumFractionDigits: 1 })}%
                </span>
              </div>
              <div className="mt-1 h-2 rounded bg-stone-100">
                <div
                  className="h-full rounded bg-primary"
                  style={{ width: pct + "%" }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
export async function MagazineStats({
  searchParams,
  desk,
}: {
  desk: Desk;
  searchParams: Promise<{ edicao?: string | string[] }>;
}) {
  const { cultura, admin, stats: root } = deskConfig(desk);
  if (deskAuth(await headers(), desk) !== "ok")
    return <p>Acesso reservado à administração.</p>;
  let issues, rows: Stats[];
  try {
    issues = await listRevistas(true, cultura);
    rows = await readStatistics(
      issues.map((i) => i.number),
      cultura ? "cultura" : "semanal"
    );
  } catch {
    return (
      <main className="mx-auto max-w-5xl px-4 py-8">
        <Link
          href={admin}
          prefetch={false}
          className="text-sm font-semibold text-primary-dark"
        >
          ‹ Gerir revistas
        </Link>
        <h1 className="mt-4 font-serif text-3xl font-bold">
          Estatísticas de leitura
        </h1>
        <p role="alert" className="mt-4 border border-red-200 bg-white p-4">
          Não foi possível consultar a base de dados. Os valores não estão
          disponíveis; não devem ser interpretados como zero.
        </p>
        <div className="mt-4">
          <StatisticsRefresh />
        </div>
      </main>
    );
  }
  const q = (await searchParams).edicao;
  const selected =
    typeof q === "string" &&
    /^\d{1,6}$/.test(q) &&
    rows.some((r) => r.number === Number(q))
      ? Number(q)
      : null;
  const filtered =
    selected === null ? rows : rows.filter((r) => r.number === selected);
  const issue = issues.find((i) => i.number === selected);
  const total = filtered.reduce((n, r) => n + r.total, 0);
  const firsts = filtered.flatMap((r) => (r.first === null ? [] : [r.first]));
  const first = firsts.length ? Math.min(...firsts) : null;
  const now = new Date(),
    today = lisbonDay(now);
  const series = dailySeries(filtered, today).filter(
    (d) => first !== null && d.day >= lisbonDay(new Date(first))
  );
  const max = Math.max(1, ...series.map((d) => d.count));
  const months = Array.from(
    new Set(filtered.flatMap((r) => r.daily.map((d) => d.day.slice(0, 7))))
  )
    .sort()
    .reverse();
  const ranking = rows
    .slice()
    .sort((a, b) => b.total - a.total || b.number - a.number);
  const sum = (field: "sources" | "devices", key: string) =>
    filtered.reduce(
      (n, r) => n + ((r[field] as Record<string, number>)[key] || 0),
      0
    );
  const qs = selected === null ? "" : "?edicao=" + selected;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={admin}
          prefetch={false}
          className="text-sm font-semibold text-primary-dark hover:underline"
        >
          ‹ Gerir revistas
        </Link>
        <div className="flex flex-wrap gap-3">
          <StatisticsRefresh />
          <a
            href={root + "/csv" + qs}
            className="rounded bg-stone-900 px-3 py-2 text-sm font-semibold text-white"
          >
            Exportar CSV
          </a>
        </div>
      </div>
      <p className="mt-6 text-[11px] uppercase tracking-wider text-primary-dark">
        Administração · Acesso reservado
      </p>
      <h1 className="mt-2 font-serif text-3xl font-bold md:text-5xl">
        Estatísticas de leitura
      </h1>
      {!cultura && (
        <>
          <CulturaDownloads compact />
          <Link
            href="/admin/revistas/cultura/estatisticas"
            prefetch={false}
            className="text-sm font-semibold text-primary-dark underline"
          >
            Estatísticas completas do Suplemento Cultura
          </Link>
        </>
      )}
      <h2 className="mt-6 font-serif text-2xl font-bold">
        {cultura ? "Suplemento Cultura" : "Revista Semanal"}
      </h2>
      <p className="mt-3 text-sm text-stone-600">
        Pedidos de abertura do PDF através das ligações do PÁGINA UM, desde o
        início da medição. Não correspondem a leitores únicos nem a
        descarregamentos completos.
      </p>
      <form action={root} className="mt-5 flex flex-wrap items-end gap-3">
        <label className="block min-w-0 flex-1 text-sm font-semibold">
          Edição
          <select
            name="edicao"
            defaultValue={selected === null ? "todas" : String(selected)}
            className="mt-1 block w-full max-w-lg rounded border border-gray-300 bg-white p-2"
          >
            <option value="todas">Todas as edições</option>
            {issues.map((i) => (
              <option key={i.number} value={i.number}>
                N.º {i.number} · {issuePeriod(i)}
              </option>
            ))}
          </select>
        </label>
        <button className="rounded bg-primary px-4 py-2 font-semibold text-white">
          Consultar
        </button>
      </form>
      <p className="mt-3 text-xs text-stone-500">
        {issue
          ? "Edição n.º " + issue.number + " · " + issuePeriod(issue)
          : "Todas as edições"}{" "}
        ·{" "}
        {first === null
          ? "Ainda sem aberturas registadas"
          : "Primeiro registo: " + dateTime(first)}{" "}
        · Consulta: {dateTime(now.getTime())}
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Total", total],
          ["Hoje", calendarCount(filtered, today)],
          ["Este mês", calendarCount(filtered, today.slice(0, 7))],
          ["Este ano", calendarCount(filtered, today.slice(0, 4))],
        ].map(([label, n]) => (
          <div
            key={label}
            className="min-w-0 rounded-md border border-gray-200 bg-white p-4"
          >
            <dt className="text-xs uppercase tracking-wider text-stone-500">
              {label}
            </dt>
            <dd className="mt-2 break-all font-serif text-3xl font-bold tabular-nums">
              {fmt(Number(n))}
            </dd>
          </div>
        ))}
      </dl>
      <section className="mt-6 rounded-md border border-gray-200 bg-white p-4 sm:p-6">
        <h2 className="font-serif text-2xl font-bold">Evolução diária</h2>
        <p className="mt-1 text-xs text-stone-500">
          Últimos 30 dias, a partir do primeiro registo. Hora de Lisboa.
        </p>
        {series.length ? (
          <div className="mt-4 space-y-1.5">
            {series.map((d) => (
              <div
                key={d.day}
                className="grid grid-cols-[48px_minmax(0,1fr)_64px] items-center gap-2 text-xs"
              >
                <span>
                  {d.day.slice(8, 10)}/{d.day.slice(5, 7)}
                </span>
                <div className="h-3 rounded-sm bg-stone-100">
                  <div
                    className="h-full rounded-sm bg-primary"
                    style={{ width: (100 * d.count) / max + "%" }}
                  />
                </div>
                <span className="text-right tabular-nums">{fmt(d.count)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-sm text-stone-500">
            Sem dados de leitura neste período.
          </p>
        )}
      </section>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <Breakdown
          title="Origem dos acessos"
          total={total}
          items={SOURCES.map((k) => ({
            label:
              cultura && k === "homepage"
                ? "Bloco da Cultura"
                : SOURCE_LABELS[k],
            count: sum("sources", k),
          }))}
        />
        <Breakdown
          title="Dispositivos"
          total={total}
          items={DEVICES.map((k) => ({
            label: DEVICE_LABELS[k],
            count: sum("devices", k),
          }))}
        />
      </div>
      <section className="mt-6 rounded-md border border-gray-200 bg-white p-4">
        <h2 className="font-serif text-2xl font-bold">Ranking das edições</h2>
        <p className="mt-2 text-xs text-stone-500">
          As primeiras 24 h, 48 h, 7 e 30 dias contam a partir da primeira
          abertura registada de cada edição. Uma janela ainda em curso tem um
          valor provisório.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-stone-50 text-xs">
              <tr>
                {["Pos.", "Edição", "Total", "Hoje", ...WINDOWS].map((h) => (
                  <th key={h} className="whitespace-nowrap px-3 py-2">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ranking.map((r, i) => (
                <tr className="border-b border-stone-100" key={r.number}>
                  <td className="px-3 py-2">{i + 1}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <Link
                      prefetch={false}
                      href={root + "?edicao=" + r.number}
                      className="font-semibold text-primary-dark hover:underline"
                    >
                      N.º {r.number}
                    </Link>
                  </td>
                  <td className="px-3 py-2 font-bold">{fmt(r.total)}</td>
                  <td className="px-3 py-2">
                    {fmt(calendarCount([r], today))}
                  </td>
                  {WINDOWS.map((w) => (
                    <td key={w} className="px-3 py-2 tabular-nums">
                      {r.first === null ? "—" : fmt(r.windows[w])}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      {months.length > 0 && (
        <section className="mt-6 rounded-md border border-gray-200 bg-white p-4">
          <h2 className="font-serif text-2xl font-bold">Histórico mensal</h2>
          <div className="mt-3 divide-y">
            {months.map((m) => (
              <div key={m} className="flex justify-between gap-3 py-2 text-sm">
                <span>{m}</span>
                <strong className="tabular-nums">
                  {fmt(calendarCount(filtered, m))}
                </strong>
              </div>
            ))}
          </div>
        </section>
      )}
      <p className="mt-6 text-xs leading-relaxed text-stone-500">
        Medição agregada, sem cookies nem registo de endereços IP pelo contador.
        Origem e dispositivo são classificações aproximadas. Excluem-se pedidos
        automáticos reconhecidos e pré-carregamentos. Ligações antigas ou
        partilhas directas do Amazon S3 não são contabilizadas. Se a base de
        dados estiver indisponível, a revista continua a abrir, mas poderá não
        ser registada a abertura. Não foram estimados acessos anteriores à
        instalação.
      </p>
    </main>
  );
}
