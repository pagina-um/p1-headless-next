"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Clock3,
  Loader2,
  LockKeyhole,
  LogOut,
  Pause,
  Play,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  AudienciasLiveReport,
  AudienciasLiveResponse,
  AudienciasLiveWindow,
} from "@/types/audiencias-live";
import {
  LISBON_TIMEZONE,
  numberFormat,
  publicPageUrl,
} from "./audiencias/helpers";

const WINDOWS: AudienciasLiveWindow[] = [5, 15, 30, 60];

function clock(value: string | null, seconds = false): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    ...(seconds ? { second: "2-digit" as const } : {}),
  }).format(new Date(value));
}

function dateTime(value: string | null): string {
  if (!value || !Number.isFinite(Date.parse(value))) return "—";
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(value));
}

function MinuteChart({ report }: { report: AudienciasLiveReport }) {
  const maximum = Math.max(1, ...report.series.map((point) => point.pageviews));
  const count = report.series.length;
  const barWidth = 720 / Math.max(1, count);
  const collectionStart = report.collectionStartedAt
    ? Date.parse(report.collectionStartedAt)
    : Infinity;
  const isCovered = (minute: string) =>
    Date.parse(minute) + 60000 > collectionStart;
  return (
    <section
      className="rounded-md border border-gray-200 bg-white p-4 shadow-sm md:p-5"
      aria-labelledby="directo-evolucao"
    >
      <h2 id="directo-evolucao" className="font-serif text-2xl font-bold">
        Visualizações por minuto
      </h2>
      <p className="mt-1 text-sm text-stone-600">
        Últimos 60 minutos apresentados. Inclui o minuto parcial das{" "}
        {clock(report.currentMinute.start)}, no último apuramento.
        {report.series.some((point) => !isCovered(point.minute))
          ? " A zona clara antecede o início da recolha."
          : ""}
      </p>
      <div className="mt-6 grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2">
        <div
          className="flex h-44 flex-col justify-between pb-0.5 text-right text-[11px] tabular-nums text-stone-500"
          aria-hidden="true"
        >
          <span>{numberFormat.format(maximum)}</span>
          <span>{numberFormat.format(maximum / 2)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0">
          <svg
            className="h-44 w-full"
            viewBox="0 0 720 180"
            preserveAspectRatio="none"
            role="img"
            aria-labelledby="directo-chart-title directo-chart-description"
          >
            <title id="directo-chart-title">
              Visualizações recebidas por minuto
            </title>
            <desc id="directo-chart-description">
              Cada barra corresponde a um minuto. O minuto em curso é parcial.
              Os valores exactos estão na tabela abaixo.
            </desc>
            {[0, 90, 179].map((y) => (
              <line
                key={y}
                x1={0}
                x2={720}
                y1={y}
                y2={y}
                stroke="#e7e5e4"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {report.series.map((point, index) => {
              const height = (point.pageviews / maximum) * 174;
              if (!isCovered(point.minute))
                return (
                  <rect
                    key={point.minute}
                    x={index * barWidth}
                    y={0}
                    width={barWidth}
                    height={180}
                    fill="#f5f5f4"
                  >
                    <title>
                      {clock(point.minute)}: antes do início da recolha
                    </title>
                  </rect>
                );
              return (
                <rect
                  key={point.minute}
                  x={index * barWidth + 1}
                  y={179 - height}
                  width={Math.max(1, barWidth - 2)}
                  height={height}
                  fill={
                    point.minute === report.currentMinute.start
                      ? "#cf2e2e"
                      : "#78716c"
                  }
                >
                  <title>
                    {clock(point.minute)}:{" "}
                    {numberFormat.format(point.pageviews)} visualizações
                    {point.minute === report.currentMinute.start
                      ? " (minuto parcial)"
                      : ""}
                  </title>
                </rect>
              );
            })}
          </svg>
          <div
            className="mt-2 flex justify-between text-[11px] tabular-nums text-stone-500"
            aria-hidden="true"
          >
            <span>{clock(report.series[0]?.minute ?? null)}</span>
            <span>
              {clock(report.series[Math.floor(count / 2)]?.minute ?? null)}
            </span>
            <span>{clock(report.series[count - 1]?.minute ?? null)}</span>
          </div>
        </div>
      </div>
      <details className="mt-5 border-t border-gray-100 pt-4 text-sm">
        <summary className="cursor-pointer font-medium text-stone-600">
          Ver os valores de cada minuto
        </summary>
        <div className="mt-3 max-h-64 overflow-auto rounded border border-gray-200">
          <table className="w-full text-left tabular-nums">
            <caption className="sr-only">
              Visualizações recebidas por minuto, em hora de Lisboa
            </caption>
            <thead className="sticky top-0 bg-stone-50 text-xs text-stone-500">
              <tr>
                <th scope="col" className="px-3 py-2">
                  Minuto · Lisboa
                </th>
                <th scope="col" className="px-3 py-2 text-right">
                  Visualizações
                </th>
              </tr>
            </thead>
            <tbody>
              {report.series
                .slice()
                .reverse()
                .map((point) => (
                  <tr key={point.minute} className="border-t border-gray-100">
                    <th scope="row" className="px-3 py-2 font-normal">
                      {dateTime(point.minute)}
                      {point.minute === report.currentMinute.start
                        ? " · parcial"
                        : ""}
                    </th>
                    <td className="px-3 py-2 text-right">
                      {isCovered(point.minute)
                        ? numberFormat.format(point.pageviews)
                        : "—"}
                      {!isCovered(point.minute) && (
                        <span className="sr-only">
                          {" "}
                          · antes do início da recolha
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

export default function AudienciasLivePanel() {
  const [windowMinutes, setWindowMinutes] = useState<AudienciasLiveWindow>(15);
  const [report, setReport] = useState<AudienciasLiveReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [visible, setVisible] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const lastSuccess = useRef(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => {
      if (!document.hidden) setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (loggingOut) return;
    let active = true;
    let inFlight = false;
    let failures = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    async function readReport() {
      if (!active || inFlight || document.hidden) return;
      inFlight = true;
      setLoading(true);
      controller = new AbortController();
      timeout = setTimeout(() => controller?.abort(), 15000);
      try {
        const response = await fetch(
          `/audiencias/directo/dados?minutes=${windowMinutes}`,
          {
            credentials: "same-origin",
            cache: "no-store",
            redirect: "error",
            signal: controller.signal,
            headers: { Accept: "application/json" },
          }
        );
        if (response.status === 401) {
          active = false;
          setReport(null);
          window.location.replace("/audiencias/entrar");
          return;
        }
        if (!response.headers.get("content-type")?.includes("application/json"))
          throw new Error(
            "Não foi possível consultar os dados. A ligação será tentada novamente."
          );
        const result = (await response.json()) as AudienciasLiveResponse;
        if (!response.ok || result.ok !== true)
          throw new Error(
            result.ok === false
              ? result.message
              : "Não foi possível consultar os dados."
          );
        if (!active) return;
        failures = 0;
        lastSuccess.current = Date.now();
        setNow(Date.now());
        setReport(result);
        setError(null);
      } catch (caught) {
        if (!active) return;
        failures += 1;
        setError(
          caught instanceof Error && caught.name !== "AbortError"
            ? caught.message
            : "A consulta demorou demasiado. A ligação será tentada novamente."
        );
      } finally {
        clearTimeout(timeout);
        inFlight = false;
        if (active) {
          setLoading(false);
          if (!paused && !document.hidden)
            timer = setTimeout(
              () => void readReport(),
              Math.min(60000, 10000 * 2 ** failures)
            );
        }
      }
    }

    function onVisibilityChange() {
      setVisible(!document.hidden);
      clearTimeout(timer);
      if (!document.hidden && !paused) void readReport();
    }

    setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibilityChange);
    void readReport();
    return () => {
      active = false;
      clearTimeout(timer);
      clearTimeout(timeout);
      controller?.abort();
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [windowMinutes, paused, refresh, loggingOut]);

  async function signOut() {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      const response = await fetch("/audiencias/sair", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        headers: { Accept: "application/json" },
      });
      if (!response.ok || !(await response.json()).ok)
        throw new Error("Logout failed");
      setReport(null);
      window.location.replace("/audiencias/entrar");
    } catch {
      setLoggingOut(false);
      setLogoutError("Não foi possível terminar a sessão. Tenta novamente.");
    }
  }

  const stale = Boolean(report && (error || now - lastSuccess.current > 30000));
  const hasEvents = Boolean(report?.lastEventAt);
  const estimatedServerNow = report
    ? Date.parse(report.generatedAt) + Math.max(0, now - lastSuccess.current)
    : 0;
  const currentMinuteIsFresh = Boolean(
    report &&
      estimatedServerNow < Date.parse(report.currentMinute.start) + 60000 &&
      !stale
  );
  const matchingWindow = report?.windowMinutes === windowMinutes;
  const selectedTotal = report?.windows[windowMinutes] ?? 0;
  const partialWindow =
    report?.collectionStartedAt &&
    Date.parse(report.collectionStartedAt) >
      Date.parse(report.generatedAt) - windowMinutes * 60000;
  const statusText = paused
    ? "Actualização pausada"
    : !visible
      ? "Actualização em pausa neste separador"
      : stale
        ? "Dados por actualizar"
        : report?.status === "delayed"
          ? "Sem eventos recentes"
          : report?.status === "waiting"
            ? "À espera dos primeiros eventos"
            : report
              ? "A receber dados"
              : "A ligar…";

  return (
    <div className="min-w-0 text-stone-900">
      <header className="border-b border-gray-200 pb-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="text-[11px] font-semibold uppercase tracking-[0.2em] text-stone-600 hover:text-primary"
          >
            PÁGINA UM <span className="mx-2 font-normal text-stone-300">/</span>{" "}
            Direcção editorial
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-[11px] text-stone-500">
            <LockKeyhole className="h-3 w-3" />
            Acesso privado
          </span>
        </div>
        <div className="mt-6 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
              Audiências
            </p>
            <h1 className="mt-2 font-serif text-4xl font-bold md:text-6xl">
              Em directo
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-600 md:text-base">
              Visualizações do PÁGINA UM ao minuto, à medida que os eventos são
              recebidos.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={loggingOut}
              onClick={() => setPaused(!paused)}
            >
              {paused ? <Play /> : <Pause />}
              {paused ? "Retomar" : "Pausar"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loading || loggingOut}
              onClick={() => setRefresh((value) => value + 1)}
            >
              <RefreshCw className={loading ? "animate-spin" : ""} />
              Actualizar
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loggingOut}
              onClick={() => void signOut()}
            >
              {loggingOut ? <Loader2 className="animate-spin" /> : <LogOut />}
              {loggingOut ? "A sair…" : "Sair"}
            </Button>
          </div>
        </div>
      </header>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-stone-500">
        <span className="inline-flex items-center gap-2" role="status">
          <span
            className={`h-2 w-2 rounded-full ${report?.status === "live" && !stale && !paused ? "bg-primary" : "bg-stone-400"}`}
          />
          {statusText}
        </span>
        <span>
          {paused
            ? "Actualiza manualmente ou retoma a leitura automática."
            : "Consulta automática a cada 10 segundos · Hora de Lisboa"}
        </span>
      </div>

      {(error || logoutError) && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-md border border-gray-200 bg-white p-4 text-sm text-primary-dark"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {logoutError || error}
            {report && !logoutError
              ? ` Os números apresentados correspondem à consulta das ${clock(report.generatedAt, true)}.`
              : ""}
          </p>
        </div>
      )}

      {!report && (
        <div
          role="status"
          className="mt-6 rounded-md border border-gray-200 bg-white p-6 text-sm text-stone-600"
        >
          {loading ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />A consultar os eventos
              recebidos…
            </span>
          ) : (
            "Os dados ainda não estão disponíveis. Usa Actualizar para tentar novamente."
          )}
        </div>
      )}

      {report && (
        <>
          <section
            className="mt-6 rounded-md border border-gray-200 bg-white p-5 shadow-sm"
            aria-labelledby="directo-minuto"
          >
            <div className="flex flex-wrap items-end justify-between gap-5">
              <div>
                <h2
                  id="directo-minuto"
                  className="text-[11px] font-medium uppercase tracking-wider text-stone-500"
                >
                  Minuto em curso
                </h2>
                <p className="mt-2 font-serif text-6xl font-bold tabular-nums">
                  {hasEvents && currentMinuteIsFresh
                    ? numberFormat.format(report.currentMinute.pageviews)
                    : "—"}
                </p>
                <p className="mt-2 text-sm text-stone-600">
                  {currentMinuteIsFresh
                    ? `${clock(report.currentMinute.start)} · visualizações recebidas · parcial`
                    : "À espera do próximo apuramento do minuto corrente."}
                </p>
              </div>
              <p className="max-w-lg text-sm leading-relaxed text-stone-600">
                Os eventos chegam em lotes. As contagens podem aumentar com a
                chegada de dados atrasados. Uma visualização não corresponde
                necessariamente a uma pessoa diferente ou a um leitor ainda no
                site.
              </p>
            </div>
          </section>

          <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {WINDOWS.map((minutes) => (
              <div
                key={minutes}
                className="min-w-0 rounded-md border border-gray-200 bg-white p-4 shadow-sm"
              >
                <dt className="text-[11px] font-medium uppercase tracking-wider text-stone-500">
                  Últimos {minutes} minutos
                </dt>
                <dd className="mt-2 font-serif text-3xl font-bold tabular-nums">
                  {hasEvents
                    ? numberFormat.format(report.windows[minutes])
                    : "—"}
                </dd>
                <p className="mt-1 text-xs text-stone-500">
                  {report.collectionStartedAt &&
                  Date.parse(report.collectionStartedAt) >
                    Date.parse(report.generatedAt) - minutes * 60000
                    ? "Recolha parcial neste período"
                    : "Visualizações recebidas"}
                </p>
              </div>
            ))}
          </dl>

          {report.status === "waiting" && (
            <p className="mt-4 rounded-md border border-gray-200 bg-white p-4 text-sm leading-relaxed text-stone-600">
              A ligação está preparada. As contagens aparecem quando chegarem os
              primeiros eventos; ainda não existe informação suficiente para
              apresentar valores.
            </p>
          )}
          {report.status === "delayed" && (
            <p className="mt-4 rounded-md border border-gray-200 bg-white p-4 text-sm leading-relaxed text-stone-600">
              Não chegaram eventos recentemente. Isto pode resultar de ausência
              de tráfego ou de atraso na entrega; as contagens deste período
              ainda podem mudar.
            </p>
          )}

          {hasEvents && (
            <div className="mt-6">
              <MinuteChart report={report} />
            </div>
          )}

          <section className="mt-6" aria-labelledby="directo-rankings">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2
                  id="directo-rankings"
                  className="font-serif text-2xl font-bold"
                >
                  Páginas e origens
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  Eventos dos últimos {windowMinutes} minutos.
                  {partialWindow
                    ? " A recolha começou durante este período."
                    : ""}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm text-stone-600">
                <span>Período</span>
                <select
                  value={windowMinutes}
                  onChange={(event) =>
                    setWindowMinutes(
                      Number(event.target.value) as AudienciasLiveWindow
                    )
                  }
                  className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm text-stone-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-700"
                >
                  {WINDOWS.map((minutes) => (
                    <option value={minutes} key={minutes}>
                      {minutes} minutos
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="grid min-w-0 gap-4 lg:grid-cols-2">
              <section
                className="min-w-0 rounded-md border border-gray-200 bg-white p-4 shadow-sm md:p-5"
                aria-labelledby="directo-paginas"
              >
                <h3
                  id="directo-paginas"
                  className="text-[11px] font-semibold uppercase tracking-wider text-stone-500"
                >
                  Páginas mais vistas
                </h3>
                {!matchingWindow ? (
                  <p className="mt-4 text-sm text-stone-500">
                    A carregar este período…
                  </p>
                ) : report.pages.length === 0 ? (
                  <p className="mt-4 text-sm text-stone-500">
                    Ainda não há visualizações recebidas para este período.
                  </p>
                ) : (
                  <ol className="mt-3 divide-y divide-gray-100">
                    {report.pages.map((page, index) => {
                      const url = publicPageUrl(page.path);
                      return (
                        <li key={page.path} className="flex min-w-0 gap-3 py-3">
                          <span className="w-5 shrink-0 pt-0.5 text-xs tabular-nums text-stone-400">
                            {index + 1}
                          </span>
                          <div className="min-w-0 flex-1">
                            {url ? (
                              <a
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="break-words text-sm font-medium leading-relaxed text-stone-900 hover:text-primary"
                              >
                                {page.label}
                                <ArrowUpRight
                                  className="ml-1 inline h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                                <span className="sr-only">
                                  {" "}
                                  (abre noutra janela)
                                </span>
                              </a>
                            ) : (
                              <span className="break-words text-sm font-medium">
                                {page.label}
                              </span>
                            )}
                            <p className="mt-1 break-all text-[11px] text-stone-500">
                              {page.path}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="text-sm font-semibold tabular-nums">
                              {numberFormat.format(page.pageviews)}
                            </p>
                            <span className="text-[11px] text-stone-500">
                              vis.
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
              <section
                className="min-w-0 rounded-md border border-gray-200 bg-white p-4 shadow-sm md:p-5"
                aria-labelledby="directo-origens"
              >
                <h3
                  id="directo-origens"
                  className="text-[11px] font-semibold uppercase tracking-wider text-stone-500"
                >
                  Origens das visualizações
                </h3>
                {!matchingWindow ? (
                  <p className="mt-4 text-sm text-stone-500">
                    A carregar este período…
                  </p>
                ) : report.referrers.length === 0 ? (
                  <p className="mt-4 text-sm text-stone-500">
                    Ainda não há origens recebidas para este período.
                  </p>
                ) : (
                  <ol className="mt-3 divide-y divide-gray-100">
                    {report.referrers.map((row) => (
                      <li key={row.referrer} className="py-3">
                        <div className="flex items-start justify-between gap-3">
                          <span className="min-w-0 break-all text-sm">
                            {row.referrer ||
                              "Acesso directo / origem desconhecida"}
                          </span>
                          <span className="shrink-0 text-sm font-semibold tabular-nums">
                            {numberFormat.format(row.pageviews)}
                          </span>
                        </div>
                        <div
                          className="mt-2 h-1 rounded bg-stone-100"
                          aria-hidden="true"
                        >
                          <div
                            className="h-1 rounded bg-stone-400"
                            style={{
                              width: `${selectedTotal > 0 ? Math.min(100, (row.pageviews / selectedTotal) * 100) : 0}%`,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            </div>
          </section>

          <footer className="mt-6 border-t border-gray-200 pt-5 text-xs leading-relaxed text-stone-500">
            <div className="flex items-start gap-2">
              <Clock3 className="mt-0.5 h-4 w-4 shrink-0" />
              <dl className="grid flex-1 gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <dt>Última consulta</dt>
                  <dd className="mt-1 tabular-nums text-stone-700">
                    {dateTime(report.generatedAt)}
                  </dd>
                </div>
                <div>
                  <dt>Último evento registado</dt>
                  <dd className="mt-1 tabular-nums text-stone-700">
                    {dateTime(report.lastEventAt)}
                  </dd>
                </div>
                <div>
                  <dt>Última recepção de eventos</dt>
                  <dd className="mt-1 tabular-nums text-stone-700">
                    {dateTime(report.lastReceivedAt)}
                  </dd>
                </div>
                <div>
                  <dt>Início da recolha</dt>
                  <dd className="mt-1 tabular-nums text-stone-700">
                    {dateTime(report.collectionStartedAt)}
                  </dd>
                </div>
              </dl>
            </div>
            <p className="mt-4">
              Fonte: Vercel Web Analytics. Os períodos contam os eventos
              recebidos segundo a hora em que ocorreram. Esta secção começa na
              activação da recolha e não reconstitui minutos anteriores. O{" "}
              <Link
                href="/audiencias"
                prefetch={false}
                className="text-stone-700 underline underline-offset-2"
              >
                histórico de audiências
              </Link>{" "}
              mantém a consulta dos períodos anteriores.
            </p>
          </footer>
        </>
      )}
    </div>
  );
}
