"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Check,
  ChevronDown,
  Download,
  Eye,
  Filter,
  Globe2,
  Info,
  Loader2,
  LockKeyhole,
  LogOut,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type {
  AudienciasError,
  AudienciasFilters,
  AudienciasPageRow,
  AudienciasRanking,
  AudienciasReport,
  AudienciasResponse,
  AudienciasRow,
} from "@/types/audiencias";
import { AudienciasChart } from "./audiencias/AudienciasChart";
import {
  createCsv,
  exclusivePeriodEnd,
  filterQuery,
  formatDate,
  formatPeriod,
  formatPeriodCutoff,
  formatTimestamp,
  lisbonToday,
  normaliseText,
  numberFormat,
  percentOf,
  publicPageUrl,
  shiftDate,
} from "./audiencias/helpers";

interface PanelProps {
  initialFilters: AudienciasFilters;
  dataStart: string | null;
}

type RankingTab = "pages" | "referrers" | "countries" | "devices";
type PageType = "all" | AudienciasPageRow["type"];
interface LocalFilters {
  search: string;
  author: string;
  category: string;
  type: PageType;
}
interface SavedView {
  id: string;
  name: string;
  filters: AudienciasFilters;
  local: LocalFilters;
}

const EMPTY_LOCAL: LocalFilters = {
  search: "",
  author: "",
  category: "",
  type: "all",
};
const STORAGE_KEY = "paginaum.audiencias.vistas.v1";
const SELECT_CLASS =
  "h-10 w-full min-w-0 rounded-md border border-gray-300 bg-white px-3 text-sm text-stone-900 outline-none focus-visible:ring-2 focus-visible:ring-stone-800 focus-visible:ring-offset-2";
const LABEL_CLASS =
  "mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-stone-500";
const PAGE_TYPES: Record<AudienciasPageRow["type"], string> = {
  article: "Artigo",
  project: "Projecto",
  page: "Página",
  unknown: "Por classificar",
};
const TAB_LABELS: Record<RankingTab, string> = {
  pages: "Páginas",
  referrers: "Origens",
  countries: "Países",
  devices: "Dispositivos",
};

function safeSavedViews(value: unknown): SavedView[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 8).filter((entry): entry is SavedView => {
    if (!entry || typeof entry !== "object") return false;
    const item = entry as SavedView;
    const filters = item.filters;
    const local = item.local;
    return (
      typeof item.id === "string" &&
      typeof item.name === "string" &&
      item.name.length <= 60 &&
      !!filters &&
      /^\d{4}-\d{2}-\d{2}$/.test(filters.from) &&
      /^\d{4}-\d{2}-\d{2}$/.test(filters.to) &&
      ["day", "hour"].includes(filters.granularity) &&
      typeof filters.compare === "boolean" &&
      ["country", "device", "referrer", "path"].every(
        (key) => typeof filters[key as keyof AudienciasFilters] === "string"
      ) &&
      ["exact", "prefix"].includes(filters.pathMode) &&
      typeof filters.excludeInternal === "boolean" &&
      [25, 50, 100].includes(filters.limit) &&
      !!local &&
      ["search", "author", "category"].every(
        (key) => typeof local[key as keyof LocalFilters] === "string"
      ) &&
      ["all", "article", "project", "page", "unknown"].includes(local.type)
    );
  });
}

function validateFilters(
  filters: AudienciasFilters,
  today: string
): string | null {
  if (!filters.from || !filters.to)
    return "Escolhe a data inicial e a data final.";
  if (filters.from > filters.to)
    return "A data inicial tem de ser anterior ou igual à data final.";
  if (filters.to > today) return "A data final não pode estar no futuro.";
  const days =
    Math.round(
      (Date.parse(`${filters.to}T12:00:00Z`) -
        Date.parse(`${filters.from}T12:00:00Z`)) /
        86400000
    ) + 1;
  if (!Number.isFinite(days) || days < 1) return "Confere as datas do período.";
  if (days > 366) return "Escolhe um período com, no máximo, 366 dias.";
  if (filters.granularity === "hour" && days > 7)
    return "A leitura por hora permite até sete dias. Escolhe um período mais curto ou a leitura por dia.";
  if (
    filters.path &&
    (!publicPageUrl(filters.path) || /[?#\s]/.test(filters.path))
  )
    return "Indica o caminho da página a partir da barra, por exemplo /projectos/.";
  return null;
}

function Change({
  current,
  previous,
}: {
  current: number | null;
  previous: number | null;
}) {
  if (current === null || previous === null)
    return <span className="text-stone-500">Comparação indisponível</span>;
  if (previous === 0)
    return (
      <span className="text-stone-500">
        {current === 0 ? "Sem variação" : "Período anterior sem registos"}
      </span>
    );
  const change = (current - previous) / previous;
  const value = new Intl.NumberFormat("pt-PT", {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(Math.abs(change));
  return (
    <span className="inline-flex items-center gap-1 font-medium text-stone-700">
      {change > 0 ? (
        <ArrowUp className="h-3.5 w-3.5" />
      ) : change < 0 ? (
        <ArrowDown className="h-3.5 w-3.5" />
      ) : null}
      {change === 0
        ? "Sem variação"
        : `${value} ${change > 0 ? "acima" : "abaixo"}`}
    </span>
  );
}

function MetricCard({
  title,
  value,
  previous,
  compare,
  icon,
  note,
}: {
  title: string;
  value: number | null;
  previous: number | null;
  compare: boolean;
  icon: React.ReactNode;
  note: string;
}) {
  return (
    <div className="min-w-0 rounded-md border border-gray-200 bg-white p-5 shadow-sm">
      <dt className="flex items-center justify-between gap-3 text-[11px] font-medium uppercase tracking-wider text-stone-500">
        {title}
        <span className="text-stone-400">{icon}</span>
      </dt>
      <dd className="mt-3 break-words font-serif text-4xl font-bold tabular-nums text-stone-900 md:text-5xl">
        {value === null ? "—" : numberFormat.format(value)}
      </dd>
      <div className="mt-3 min-h-5 text-xs">
        {compare ? (
          <Change current={value} previous={previous} />
        ) : (
          <span className="text-stone-500">Período seleccionado</span>
        )}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-stone-500">{note}</p>
    </div>
  );
}

function RankingCoverage({
  ranking,
  total,
  localFiltered,
}: {
  ranking: AudienciasRanking;
  total: number;
  localFiltered: boolean;
}) {
  return (
    <div className="flex gap-2 border-t border-gray-200 bg-stone-50 px-4 py-3 text-xs leading-relaxed text-stone-600 md:px-5">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />
      <p>
        {ranking.truncated
          ? `O ranking recebido está limitado a ${ranking.limit} linhas. As linhas identificadas representam ${percentOf(ranking.coveredPageviews, total)} das visualizações deste segmento.`
          : `${numberFormat.format(ranking.rows.length)} ${ranking.rows.length === 1 ? "linha identificada" : "linhas identificadas"} neste ranking.`}
        {ranking.other
          ? ` A fonte agrega ${numberFormat.format(ranking.other.pageviews)} visualizações em "Outros".`
          : ""}
        {localFiltered
          ? " Os filtros de autor, rubrica, tipo e texto pesquisam apenas as páginas recebidas. Os totais e o gráfico mantêm o segmento seleccionado acima."
          : ""}
        {ranking.truncated && !ranking.other
          ? " A fonte não devolveu a contagem de Outros."
          : ""}
      </p>
    </div>
  );
}

function OtherRow({
  ranking,
  total,
  filtered = false,
}: {
  ranking: AudienciasRanking;
  total: number;
  filtered?: boolean;
}) {
  if (!ranking.other) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 bg-stone-50 px-4 py-3 text-sm md:px-5">
      <div className="min-w-0">
        <span className="font-medium text-stone-700">Outros</span>
        <p className="mt-0.5 text-xs text-stone-500">
          {filtered
            ? "Agregado da fonte. Não abrangido pelos filtros do ranking."
            : "Páginas ou valores agregados pela fonte."}
        </p>
      </div>
      <div className="text-right">
        <span className="font-medium tabular-nums text-stone-800">
          {numberFormat.format(ranking.other.pageviews)}
        </span>
        <span className="ml-2 text-xs tabular-nums text-stone-500">
          {percentOf(ranking.other.pageviews, total)}
        </span>
      </div>
    </div>
  );
}

export default function AudienciasPanel({
  initialFilters,
  dataStart,
}: PanelProps) {
  const initialRef = useRef(initialFilters);
  const controllerRef = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState(initialFilters);
  const [applied, setApplied] = useState(initialFilters);
  const [data, setData] = useState<AudienciasReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [error, setError] = useState<AudienciasError | null>(null);
  const [validation, setValidation] = useState<string | null>(null);
  const [local, setLocal] = useState<LocalFilters>(EMPTY_LOCAL);
  const [tab, setTab] = useState<RankingTab>("pages");
  const [saved, setSaved] = useState<SavedView[]>([]);
  const [saveName, setSaveName] = useState("");
  const [storageNote, setStorageNote] = useState("");
  const [savedSelection, setSavedSelection] = useState("");
  const [visibleCount, setVisibleCount] = useState(25);
  const today = lisbonToday();

  const loadReport = useCallback(async (filters: AudienciasFilters) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setApplied(filters);
    try {
      const response = await fetch(
        `/audiencias/dados?${filterQuery(filters)}`,
        {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        }
      );
      if (response.status === 401) {
        setData(null);
        setError({
          ok: false,
          code: "UNAUTHORISED",
          message:
            "A sessão terminou ou não permite consultar as audiências. Entra novamente com o acesso privado do PÁGINA UM.",
        });
        return;
      }
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error("Invalid response");
      const payload = (await response.json()) as AudienciasResponse;
      if (!response.ok || !payload.ok) {
        setData(null);
        setError(
          !payload.ok
            ? payload
            : {
                ok: false,
                code: "SOURCE_UNAVAILABLE",
                message:
                  "A fonte não respondeu à consulta. Tenta novamente dentro de instantes.",
              }
        );
        return;
      }
      setData(payload);
    } catch (reason) {
      if (reason instanceof Error && reason.name === "AbortError") return;
      setData(null);
      setError({
        ok: false,
        code: "SOURCE_UNAVAILABLE",
        message:
          "Não foi possível obter os dados. Confere a ligação e volta a tentar.",
      });
    } finally {
      if (controllerRef.current === controller) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReport(initialRef.current);
    return () => controllerRef.current?.abort();
  }, [loadReport]);

  useEffect(() => {
    try {
      const value = localStorage.getItem(STORAGE_KEY);
      if (value) setSaved(safeSavedViews(JSON.parse(value)));
    } catch {
      setStorageNote(
        "Este navegador não permite guardar vistas. As consultas continuam disponíveis."
      );
    }
  }, []);

  useEffect(() => setVisibleCount(25), [local, tab, data]);

  const authors = useMemo(
    () =>
      Array.from(
        new Set(
          data?.pages.rows
            .map((row) => row.author)
            .filter((author): author is string => !!author) ?? []
        )
      ).sort((a, b) => a.localeCompare(b, "pt-PT")),
    [data]
  );
  const categories = useMemo(
    () =>
      Array.from(
        new Set(data?.pages.rows.flatMap((row) => row.categories) ?? [])
      ).sort((a, b) => a.localeCompare(b, "pt-PT")),
    [data]
  );
  const filteredPages = useMemo(() => {
    const search = normaliseText(local.search);
    return (data?.pages.rows ?? []).filter(
      (row) =>
        (!local.author || row.author === local.author) &&
        (!local.category || row.categories.includes(local.category)) &&
        (local.type === "all" || row.type === local.type) &&
        (!search ||
          normaliseText(
            [row.title, row.path, row.author ?? "", ...row.categories].join(" ")
          ).includes(search))
    );
  }, [data, local]);
  const hasLocalFilters = !!(
    normaliseText(local.search) ||
    local.author ||
    local.category ||
    local.type !== "all"
  );
  const changed = filterQuery(draft) !== filterQuery(applied);
  const globalFilterCount = [
    applied.country,
    applied.device,
    applied.referrer,
    applied.path,
  ].filter(Boolean).length;
  const selectedRanking = data ? data[tab] : null;
  const effectiveStart = data?.coverage.dataStart ?? dataStart;

  function applyFilters(filters: AudienciasFilters) {
    const message = validateFilters(filters, today);
    setValidation(message);
    if (message) return;
    setDraft(filters);
    void loadReport(filters);
  }

  function setPreset(
    preset: "today" | "yesterday" | "7d" | "30d" | "month" | "last-month"
  ) {
    const yesterday = shiftDate(today, -1);
    const monthStart = `${today.slice(0, 7)}-01`;
    let from = yesterday;
    let to = yesterday;
    if (preset === "today") from = to = today;
    if (preset === "7d") from = shiftDate(yesterday, -6);
    if (preset === "30d") from = shiftDate(yesterday, -29);
    if (preset === "month") {
      from = monthStart;
      to = today;
    }
    if (preset === "last-month") {
      to = shiftDate(monthStart, -1);
      from = `${to.slice(0, 7)}-01`;
    }
    const duration = (Date.parse(to) - Date.parse(from)) / 86400000 + 1;
    applyFilters({
      ...draft,
      from,
      to,
      granularity: duration > 7 ? "day" : draft.granularity,
    });
  }

  function persistViews(next: SavedView[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setSaved(next);
      setStorageNote("");
    } catch {
      setStorageNote("Não foi possível guardar a vista neste navegador.");
    }
  }

  function saveView() {
    if (!saveName.trim()) {
      setStorageNote("Dá um nome à vista antes de a guardar.");
      return;
    }
    if (saved.length >= 8) {
      setStorageNote(
        "Podes guardar até oito vistas. Elimina uma para criar outra."
      );
      return;
    }
    const message = validateFilters(draft, today);
    if (message) {
      setValidation(message);
      return;
    }
    const view = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: saveName.trim().slice(0, 60),
      filters: { ...draft },
      local: { ...local },
    };
    persistViews([...saved, view]);
    setSaveName("");
  }

  function exportRanking() {
    if (!data || !selectedRanking) return;
    const contextColumns: [string, string | number | null][] = [
      ["Data inicial", data.period.from],
      ["Data final", data.period.to],
      ["Fuso horário", data.period.timezone],
      ["Filtro país", data.filters.country],
      ["Filtro dispositivo", data.filters.device],
      ["Filtro origem", data.filters.referrer],
      ["Filtro caminho", data.filters.path],
      [
        "Correspondência do caminho",
        data.filters.pathMode === "exact" ? "Exacta" : "Prefixo",
      ],
      [
        "Excluir caminhos internos",
        data.filters.excludeInternal ? "Sim" : "Não",
      ],
      [
        "Granularidade temporal",
        data.filters.granularity === "day" ? "Diária" : "Horária",
      ],
      ["Comparar período anterior", data.filters.compare ? "Sim" : "Não"],
      ["Ranking exportado", TAB_LABELS[tab]],
      ["Limite pedido de páginas", data.filters.limit],
      ["Limite deste ranking", selectedRanking.limit],
      [
        "Ranking truncado ou incompleto",
        selectedRanking.truncated ? "Sim" : "Não",
      ],
      ["Pesquisa no ranking", tab === "pages" ? local.search.trim() : ""],
      ["Filtro de autor no ranking", tab === "pages" ? local.author : ""],
      ["Filtro de rubrica no ranking", tab === "pages" ? local.category : ""],
      [
        "Filtro de tipo no ranking",
        tab === "pages" && local.type !== "all" ? PAGE_TYPES[local.type] : "",
      ],
      ["Início consultado (UTC)", data.period.since],
      ["Fim consultado (UTC, inclusivo)", data.period.until],
      ["Corte dos dados (UTC, exclusivo)", exclusivePeriodEnd(data.period.until)],
      ["Período em curso", data.period.partial ? "Sim" : "Não"],
      ["Consulta efectuada em (UTC)", data.source.fetchedAt],
    ];
    const contextHeaders = contextColumns.map(([label]) => label);
    const context = contextColumns.map(([, value]) => value);
    let rows: (string | number | null)[][];
    if (tab === "pages") {
      rows = [
        [
          "Página",
          "Caminho",
          "Tipo",
          "Autor",
          "Rubricas",
          "Publicação",
          "Visualizações",
          "Visitantes medidos por página",
          "% das visualizações do segmento",
          ...contextHeaders,
        ],
        ...filteredPages.map((row) => [
          row.title,
          row.path,
          PAGE_TYPES[row.type],
          row.author,
          row.categories.join(" | "),
          row.publishedAt,
          row.pageviews,
          row.visitors,
          percentOf(row.pageviews, data.totals.pageviews),
          ...context,
        ]),
      ];
      if (selectedRanking.other && !hasLocalFilters)
        rows.push([
          "Outros (agregado da fonte)",
          "",
          "",
          "",
          "",
          "",
          selectedRanking.other.pageviews,
          selectedRanking.other.visitors,
          percentOf(selectedRanking.other.pageviews, data.totals.pageviews),
          ...context,
        ]);
    } else {
      rows = [
        [
          TAB_LABELS[tab],
          "Valor na fonte",
          "Visualizações",
          "Visitantes medidos por linha",
          "% das visualizações do segmento",
          ...contextHeaders,
        ],
        ...selectedRanking.rows.map((row) => [
          row.label,
          row.key,
          row.pageviews,
          row.visitors,
          percentOf(row.pageviews, data.totals.pageviews),
          ...context,
        ]),
      ];
      if (selectedRanking.other)
        rows.push([
          "Outros (agregado da fonte)",
          "",
          selectedRanking.other.pageviews,
          selectedRanking.other.visitors,
          percentOf(selectedRanking.other.pageviews, data.totals.pageviews),
          ...context,
        ]);
    }
    const blob = new Blob([createCsv(rows)], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `paginaum-audiencias-${tab}-${data.period.from}-${data.period.to}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function filterByDimension(row: AudienciasRow) {
    const field =
      tab === "countries"
        ? "country"
        : tab === "devices"
          ? "device"
          : "referrer";
    if (!row.key && tab !== "referrers") return;
    applyFilters({ ...applied, [field]: row.key || "direct" });
  }

  async function signOut() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    controllerRef.current?.abort();
    try {
      const response = await fetch("/audiencias/sair", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        redirect: "error",
        headers: { Accept: "application/json" },
      });
      if (!response.headers.get("content-type")?.includes("application/json"))
        throw new Error("Invalid logout response");
      const result = (await response.json()) as {
        ok?: boolean;
        message?: string;
      };
      if (!response.ok || result.ok !== true) {
        setLogoutError(
          typeof result.message === "string" && result.message
            ? result.message
            : "Não foi possível terminar a sessão. Tenta novamente."
        );
        setLoggingOut(false);
        return;
      }
      setData(null);
      window.location.replace("/audiencias/entrar");
    } catch {
      setLogoutError(
        "Não foi possível terminar a sessão. Confere a ligação e tenta novamente."
      );
      setLoggingOut(false);
    }
  }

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
            <h1 className="font-serif text-4xl font-bold md:text-6xl">
              Audiências
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-600 md:text-base">
              O alcance do PÁGINA UM, por período, página e origem dos leitores.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={loading || loggingOut}
              onClick={() => void loadReport(applied)}
              className="border-gray-300 bg-white text-stone-700"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Actualizar
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={loggingOut}
              onClick={() => void signOut()}
              className="border-gray-300 bg-white text-stone-700"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <LogOut className="h-4 w-4" />
              )}
              {loggingOut ? "A sair…" : "Sair"}
            </Button>
          </div>
        </div>
      </header>

      {logoutError && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-md border border-gray-200 bg-white p-4 text-sm leading-relaxed text-primary-dark"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{logoutError}</span>
        </p>
      )}

      <section
        aria-labelledby="audiencias-filtros"
        className="mt-6 rounded-md border border-gray-200 bg-white p-4 shadow-sm md:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2
            id="audiencias-filtros"
            className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-stone-500"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Período e segmento
          </h2>
          <span className="text-xs text-stone-500">
            Datas e horas de Lisboa
          </span>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ["yesterday", "Ontem"],
              ["7d", "7 dias completos"],
              ["30d", "30 dias completos"],
              ["month", "Este mês"],
              ["last-month", "Mês passado"],
              ["today", "Hoje"],
            ] as const
          ).map(([preset, label]) => (
            <button
              key={preset}
              type="button"
              disabled={loading}
              onClick={() => setPreset(preset)}
              className="rounded border border-gray-200 px-3 py-2 text-xs font-medium text-stone-600 transition-colors hover:border-stone-400 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-700 disabled:opacity-50"
            >
              {label}
            </button>
          ))}
        </div>
        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault();
            applyFilters(draft);
          }}
        >
          <div className="grid min-w-0 grid-cols-2 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
            <label className="min-w-0">
              <span className={LABEL_CLASS}>De</span>
              <Input
                type="date"
                required
                max={today}
                value={draft.from}
                onChange={(event) =>
                  setDraft({ ...draft, from: event.target.value })
                }
                className="min-w-0 border-gray-300 px-2 text-sm [color-scheme:light]"
              />
            </label>
            <label className="min-w-0">
              <span className={LABEL_CLASS}>Até</span>
              <Input
                type="date"
                required
                max={today}
                value={draft.to}
                onChange={(event) =>
                  setDraft({ ...draft, to: event.target.value })
                }
                className="min-w-0 border-gray-300 px-2 text-sm [color-scheme:light]"
              />
            </label>
            <label className="min-w-0">
              <span className={LABEL_CLASS}>Leitura</span>
              <select
                className={SELECT_CLASS}
                value={draft.granularity}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    granularity: event.target.value as "day" | "hour",
                  })
                }
              >
                <option value="day">Por dia</option>
                <option value="hour">Por hora · até 7 dias</option>
              </select>
            </label>
            <Button
              type="submit"
              disabled={loading}
              className="min-w-0 self-end bg-primary px-3 text-white hover:bg-primary-dark"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Filter className="h-4 w-4" />
              )}
              <span className="sm:hidden">
                {changed ? "Aplicar" : "Consultar"}
              </span>
              <span className="hidden sm:inline">
                {changed ? "Aplicar alterações" : "Consultar"}
              </span>
            </Button>
          </div>
          <label className="mt-4 flex items-start gap-2.5 text-sm text-stone-600">
            <input
              type="checkbox"
              checked={draft.compare}
              onChange={(event) =>
                setDraft({ ...draft, compare: event.target.checked })
              }
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#cf2e2e]"
            />
            <span>Comparar com o período anterior equivalente</span>
          </label>

          <details className="mt-4 border-t border-gray-100 pt-4">
            <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 text-sm font-medium text-stone-700">
              <ChevronDown className="h-4 w-4" />
              Segmentar a audiência
              <span className="w-full pl-6 text-xs font-normal text-stone-500 sm:ml-auto sm:w-auto sm:pl-0">
                País, origem, dispositivo e página
              </span>
            </summary>
            <div className="mt-4 grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="min-w-0">
                <span className={LABEL_CLASS}>País · código</span>
                <Input
                  list="audiencias-paises"
                  placeholder="Todos · ex.: PT"
                  value={draft.country}
                  maxLength={2}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      country: event.target.value.toUpperCase().trim(),
                    })
                  }
                  className="border-gray-300"
                />
                <datalist id="audiencias-paises">
                  {data?.countries.rows.map((row) => (
                    <option key={row.key} value={row.key}>
                      {row.label}
                    </option>
                  ))}
                </datalist>
              </label>
              <label className="min-w-0">
                <span className={LABEL_CLASS}>Dispositivo</span>
                <select
                  value={draft.device}
                  onChange={(event) =>
                    setDraft({ ...draft, device: event.target.value })
                  }
                  className={SELECT_CLASS}
                >
                  <option value="">Todos</option>
                  <option value="desktop">Computador</option>
                  <option value="mobile">Telemóvel</option>
                  <option value="tablet">Tablet</option>
                  {draft.device &&
                    !["desktop", "mobile", "tablet"].includes(draft.device) && (
                      <option value={draft.device}>{draft.device}</option>
                    )}
                </select>
              </label>
              <label className="min-w-0 sm:col-span-2">
                <span className={LABEL_CLASS}>
                  Site de origem · valor exacto
                </span>
                <Input
                  list="audiencias-origens"
                  placeholder="Todas as origens"
                  value={draft.referrer}
                  onChange={(event) =>
                    setDraft({ ...draft, referrer: event.target.value })
                  }
                  className="border-gray-300"
                />
                <datalist id="audiencias-origens">
                  {data?.referrers.rows.map((row) => (
                    <option key={row.key} value={row.key}>
                      {row.label}
                    </option>
                  ))}
                </datalist>
              </label>
              <label className="min-w-0 sm:col-span-2 lg:col-span-3">
                <span className={LABEL_CLASS}>Caminho da página</span>
                <Input
                  placeholder="Todas as páginas · ex.: /projectos/"
                  value={draft.path}
                  onChange={(event) =>
                    setDraft({ ...draft, path: event.target.value })
                  }
                  className="border-gray-300"
                />
              </label>
              <label className="min-w-0">
                <span className={LABEL_CLASS}>Correspondência</span>
                <select
                  value={draft.pathMode}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      pathMode: event.target.value as "exact" | "prefix",
                    })
                  }
                  className={SELECT_CLASS}
                >
                  <option value="prefix">Começa por este caminho</option>
                  <option value="exact">Apenas esta página</option>
                </select>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-stone-600 sm:col-span-2 lg:col-span-3">
                <input
                  type="checkbox"
                  checked={draft.excludeInternal}
                  onChange={(event) =>
                    setDraft({
                      ...draft,
                      excludeInternal: event.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#cf2e2e]"
                />
                <span>
                  Excluir páginas de administração e testes
                  <span className="mt-1 block text-xs text-stone-500">
                    Esta opção filtra caminhos. Não identifica as visitas da
                    equipa editorial.
                  </span>
                </span>
              </label>
              <label className="min-w-0">
                <span className={LABEL_CLASS}>Páginas no ranking</span>
                <select
                  value={draft.limit}
                  onChange={(event) =>
                    setDraft({ ...draft, limit: Number(event.target.value) })
                  }
                  className={SELECT_CLASS}
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100 · máximo da fonte</option>
                </select>
              </label>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                size="sm"
                disabled={loading}
                className="bg-primary text-white hover:bg-primary-dark"
              >
                Aplicar segmento
              </Button>
              <button
                type="button"
                onClick={() =>
                  applyFilters({
                    ...draft,
                    country: "",
                    device: "",
                    referrer: "",
                    path: "",
                    pathMode: "prefix",
                  })
                }
                disabled={loading}
                className="text-xs text-stone-500 underline underline-offset-4 hover:text-stone-900 disabled:opacity-50"
              >
                Limpar segmentação
              </button>
            </div>
          </details>
          {validation && (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 text-sm text-primary-dark"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {validation}
            </p>
          )}
        </form>

        <details className="mt-4 border-t border-gray-100 pt-4">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-stone-700">
            <Save className="h-4 w-4" />
            Vistas guardadas
            <span className="ml-auto text-xs font-normal text-stone-500">
              {saved.length}/8
            </span>
          </summary>
          <p className="mt-3 text-xs leading-relaxed text-stone-500">
            Guarda apenas as datas e os filtros neste navegador. Os dados e as
            credenciais não são guardados aqui.
          </p>
          <div className="mt-3 grid min-w-0 gap-3 md:grid-cols-2">
            <div className="flex min-w-0 gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Nome da vista</span>
                <Input
                  placeholder="Ex.: Projectos · Novembro"
                  value={saveName}
                  maxLength={60}
                  onChange={(event) => setSaveName(event.target.value)}
                  className="border-gray-300"
                />
              </label>
              <Button type="button" variant="outline" onClick={saveView}>
                <Save className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only">Guardar</span>
              </Button>
            </div>
            <div className="flex min-w-0 gap-2">
              <label className="min-w-0 flex-1">
                <span className="sr-only">Abrir vista guardada</span>
                <select
                  className={SELECT_CLASS}
                  value={savedSelection}
                  onChange={(event) => {
                    const id = event.target.value;
                    setSavedSelection(id);
                    const view = saved.find((item) => item.id === id);
                    if (view) {
                      setLocal(view.local);
                      applyFilters(view.filters);
                    }
                  }}
                  disabled={!saved.length || loading}
                >
                  <option value="">
                    {saved.length
                      ? "Abrir vista guardada…"
                      : "Sem vistas guardadas"}
                  </option>
                  {saved.map((view) => (
                    <option key={view.id} value={view.id}>
                      {view.name}
                    </option>
                  ))}
                </select>
              </label>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Eliminar vista seleccionada"
                disabled={!savedSelection}
                onClick={() => {
                  persistViews(
                    saved.filter((view) => view.id !== savedSelection)
                  );
                  setSavedSelection("");
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {storageNote && (
            <p role="status" className="mt-3 text-xs text-stone-600">
              {storageNote}
            </p>
          )}
        </details>
      </section>

      {loading && !data && (
        <div
          role="status"
          aria-live="polite"
          className="mt-6 rounded-md border border-gray-200 bg-white px-6 py-16 text-center"
        >
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-stone-400" />
          <p className="mt-4 font-serif text-lg font-bold">
            A consultar as audiências
          </p>
          <p className="mt-2 text-sm text-stone-500">
            A recolher os totais, a evolução e os rankings deste período.
          </p>
        </div>
      )}

      {!loading && error && (
        <section
          role="alert"
          className="mt-6 rounded-md border border-gray-200 bg-white p-6 md:p-8"
        >
          <div className="flex items-start gap-4">
            <div className="rounded-full bg-stone-100 p-3 text-stone-600">
              {error.code === "NOT_CONFIGURED" ? (
                <LockKeyhole className="h-5 w-5" />
              ) : (
                <AlertCircle className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-stone-500">
                {error.code === "NOT_CONFIGURED"
                  ? "Ligação à fonte"
                  : "Consulta interrompida"}
              </p>
              <h2 className="mt-2 font-serif text-2xl font-bold">
                {error.code === "NOT_CONFIGURED"
                  ? "O painel aguarda a ligação aos dados"
                  : error.code === "UNAUTHORISED"
                    ? "A sessão terminou"
                    : error.code === "RATE_LIMITED"
                      ? "A fonte atingiu o limite de consultas"
                      : "Não foi possível apresentar as audiências"}
              </h2>
              <p className="mt-3 max-w-2xl break-words text-sm leading-relaxed text-stone-600">
                {error.message}
              </p>
              {error.code === "NOT_CONFIGURED" && (
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-stone-600">
                  A ligação é configurada no servidor. Quando estiver activa,
                  esta página apresenta as medições disponíveis na Vercel.
                </p>
              )}
              {error.code === "UNAUTHORISED" ? (
                <Button
                  asChild
                  className="mt-5 bg-primary text-white hover:bg-primary-dark"
                >
                  <Link href="/audiencias/entrar">
                    <LockKeyhole className="h-4 w-4" />
                    Entrar novamente
                  </Link>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  className="mt-5"
                  onClick={() => void loadReport(applied)}
                >
                  <RefreshCw className="h-4 w-4" />
                  {error.code === "NOT_CONFIGURED"
                    ? "Verificar ligação"
                    : "Tentar novamente"}
                </Button>
              )}
            </div>
          </div>
        </section>
      )}

      {data && (
        <div
          aria-busy={loading}
          className={`mt-7 transition-opacity ${loading ? "pointer-events-none opacity-50" : ""}`}
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-serif text-2xl font-bold">
                {formatPeriod(data.period.from, data.period.to)}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                {data.comparison
                  ? `Comparação: ${formatPeriod(data.comparison.period.from, data.comparison.period.to)}`
                  : "Sem comparação entre períodos"}
                {data.period.partial
                  ? " · Período em curso"
                  : " · Dias completos"}
              </p>
              {data.period.partial && (
                <p className="mt-2 text-xs leading-relaxed text-stone-600">
                  Dados até {formatPeriodCutoff(data.period.until)} (hora de
                  Lisboa). Apenas horas completas.
                  {data.comparison && (
                    <span className="mt-1 block">
                      A comparação usa a mesma duração, limitada ao período
                      anterior, com corte em{" "}
                      {formatPeriodCutoff(data.comparison.period.until)}.
                    </span>
                  )}
                </p>
              )}
            </div>
            <div className="text-xs text-stone-500">
              {loading ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3 w-3 animate-spin" />A actualizar…
                </span>
              ) : (
                `Consulta de ${formatTimestamp(data.source.fetchedAt)}`
              )}
            </div>
          </div>
          {globalFilterCount > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-stone-500">Segmento:</span>
              {(
                [
                  ["country", "País"],
                  ["device", "Dispositivo"],
                  ["referrer", "Origem"],
                  ["path", "Página"],
                ] as const
              )
                .filter(([field]) => !!data.filters[field])
                .map(([field, label]) => (
                  <button
                    key={field}
                    type="button"
                    className="inline-flex max-w-full items-center gap-2 rounded-full border border-gray-300 bg-white px-3 py-1.5 text-stone-700"
                    onClick={() => applyFilters({ ...applied, [field]: "" })}
                  >
                    <span className="min-w-0 break-all">
                      {label}: {data.filters[field]}
                    </span>
                    <X
                      className="h-3 w-3 shrink-0"
                      aria-label={`Remover filtro ${label}`}
                    />
                  </button>
                ))}
            </div>
          )}

          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <MetricCard
              title="Visualizações"
              value={data.totals.pageviews}
              previous={data.comparison?.totals.pageviews ?? null}
              compare={!!data.comparison}
              icon={<Eye className="h-4 w-4" />}
              note="Aberturas de páginas registadas neste período e segmento."
            />
            <MetricCard
              title="Visitantes medidos"
              value={data.totals.visitors}
              previous={data.comparison?.totals.visitors ?? null}
              compare={!!data.comparison}
              icon={<Users className="h-4 w-4" />}
              note="Estimativa fornecida pela Vercel para este segmento. Não corresponde a pessoas identificadas."
            />
          </dl>

          {(data.warnings.length > 0 ||
            data.coverage.requestedBeforeDataStart ||
            !data.coverage.seriesComplete) && (
            <div className="mt-4 rounded-md border border-gray-200 bg-stone-50 p-4 text-xs leading-relaxed text-stone-600">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
                <div>
                  <p className="font-semibold text-stone-700">
                    Cobertura dos dados
                  </p>
                  {data.coverage.requestedBeforeDataStart && (
                    <p className="mt-1">
                      O período começa antes do início conhecido da recolha
                      {effectiveStart
                        ? `, em ${formatDate(effectiveStart, true)}`
                        : ""}
                      . Os valores não abrangem necessariamente todos os dias
                      pedidos.
                    </p>
                  )}
                  {!data.coverage.seriesComplete && (
                    <p className="mt-1">
                      A série temporal está incompleta. Os pontos disponíveis
                      não representam uma recolha contínua em todo o período.
                    </p>
                  )}
                  {data.warnings.map((warning, index) => (
                    <p key={`${index}-${warning}`} className="mt-1">
                      {warning}
                    </p>
                  ))}
                </div>
              </div>
            </div>
          )}

          <section
            aria-labelledby="audiencias-evolucao"
            className="mt-6 min-w-0 rounded-md border border-gray-200 bg-white p-4 shadow-sm md:p-5"
          >
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2
                  id="audiencias-evolucao"
                  className="font-serif text-2xl font-bold"
                >
                  Evolução das visualizações
                </h2>
                <p className="mt-1 text-xs text-stone-500">
                  {data.filters.granularity === "day"
                    ? "Distribuição diária"
                    : "Distribuição por hora"}{" "}
                  no segmento seleccionado.
                </p>
              </div>
              <span className="rounded border border-gray-200 px-2 py-1 text-[11px] text-stone-500">
                {data.filters.granularity === "day" ? "Por dia" : "Por hora"}
              </span>
            </div>
            <AudienciasChart
              points={data.series}
              granularity={data.filters.granularity}
            />
          </section>

          <section
            aria-labelledby="audiencias-rankings"
            className="mt-8 min-w-0"
          >
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-stone-500">
                  Explorar a audiência
                </p>
                <h2
                  id="audiencias-rankings"
                  className="mt-2 font-serif text-2xl font-bold md:text-3xl"
                >
                  Rankings
                </h2>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={exportRanking}
                disabled={loading || !selectedRanking?.rows.length}
                className="bg-white"
              >
                <Download className="h-4 w-4" />
                Exportar este ranking
              </Button>
            </div>
            <div className="min-w-0 overflow-hidden rounded-md border border-gray-200 bg-white shadow-sm">
              <div
                role="tablist"
                aria-label="Tipo de ranking"
                className="grid grid-cols-2 border-b border-gray-200 sm:grid-cols-4"
              >
                {(Object.keys(TAB_LABELS) as RankingTab[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={tab === value}
                    tabIndex={tab === value ? 0 : -1}
                    id={`audiencias-tab-${value}`}
                    aria-controls="audiencias-ranking-content"
                    onClick={() => setTab(value)}
                    onKeyDown={(event) => {
                      const tabs = Object.keys(TAB_LABELS) as RankingTab[];
                      if (
                        !["ArrowLeft", "ArrowRight", "Home", "End"].includes(
                          event.key
                        )
                      )
                        return;
                      event.preventDefault();
                      const index = tabs.indexOf(value);
                      const next =
                        event.key === "Home"
                          ? tabs[0]
                          : event.key === "End"
                            ? tabs[tabs.length - 1]
                            : tabs[
                                (index +
                                  (event.key === "ArrowLeft" ? -1 : 1) +
                                  tabs.length) %
                                  tabs.length
                              ];
                      setTab(next);
                      document
                        .getElementById(`audiencias-tab-${next}`)
                        ?.focus();
                    }}
                    className={`border-b-2 px-3 py-3.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stone-700 ${tab === value ? "border-primary bg-stone-50 text-stone-900" : "border-transparent text-stone-500 hover:bg-stone-50 hover:text-stone-800"}`}
                  >
                    {TAB_LABELS[value]}
                  </button>
                ))}
              </div>
              <div
                id="audiencias-ranking-content"
                role="tabpanel"
                aria-labelledby={`audiencias-tab-${tab}`}
              >
                {tab === "pages" ? (
                  <>
                    <div className="border-b border-gray-200 p-4 md:p-5">
                      <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-stone-400" />
                        <Input
                          aria-label="Pesquisar nas páginas recebidas"
                          placeholder="Pesquisar título, autor ou caminho nos resultados"
                          value={local.search}
                          onChange={(event) =>
                            setLocal({ ...local, search: event.target.value })
                          }
                          className="border-gray-300 pl-9 text-sm"
                        />
                      </div>
                      <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
                        <label className="min-w-0">
                          <span className={LABEL_CLASS}>Autor</span>
                          <select
                            value={local.author}
                            onChange={(event) =>
                              setLocal({ ...local, author: event.target.value })
                            }
                            className={SELECT_CLASS}
                          >
                            <option value="">Todos os autores recebidos</option>
                            {local.author &&
                              !authors.includes(local.author) && (
                                <option value={local.author}>
                                  {local.author} · sem resultados
                                </option>
                              )}
                            {authors.map((author) => (
                              <option key={author} value={author}>
                                {author}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="min-w-0">
                          <span className={LABEL_CLASS}>Rubrica</span>
                          <select
                            value={local.category}
                            onChange={(event) =>
                              setLocal({
                                ...local,
                                category: event.target.value,
                              })
                            }
                            className={SELECT_CLASS}
                          >
                            <option value="">
                              Todas as rubricas recebidas
                            </option>
                            {local.category &&
                              !categories.includes(local.category) && (
                                <option value={local.category}>
                                  {local.category} · sem resultados
                                </option>
                              )}
                            {categories.map((category) => (
                              <option key={category} value={category}>
                                {category}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="min-w-0">
                          <span className={LABEL_CLASS}>Tipo de conteúdo</span>
                          <select
                            value={local.type}
                            onChange={(event) =>
                              setLocal({
                                ...local,
                                type: event.target.value as PageType,
                              })
                            }
                            className={SELECT_CLASS}
                          >
                            <option value="all">Todos</option>
                            {Object.entries(PAGE_TYPES).map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              )
                            )}
                          </select>
                        </label>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                        <p>
                          {filteredPages.length} de {data.pages.rows.length}{" "}
                          páginas recebidas · filtros apenas deste ranking
                        </p>
                        {hasLocalFilters && (
                          <button
                            type="button"
                            onClick={() => setLocal(EMPTY_LOCAL)}
                            className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-stone-900"
                          >
                            <X className="h-3 w-3" />
                            Limpar filtros
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="hidden grid-cols-[minmax(0,1fr)_110px_105px] gap-4 border-b border-gray-100 px-5 py-3 text-[10px] font-medium uppercase tracking-wider text-stone-500 md:grid">
                      <span>Página / conteúdo</span>
                      <span className="text-right">Visualizações</span>
                      <span className="text-right">Visitantes¹</span>
                    </div>
                    {filteredPages.length ? (
                      <ol className="divide-y divide-gray-100">
                        {filteredPages
                          .slice(0, visibleCount)
                          .map((row, index) => {
                            const href = publicPageUrl(row.path);
                            return (
                              <li
                                key={row.key}
                                className="px-4 py-4 transition-colors hover:bg-stone-50 md:px-5"
                              >
                                <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_110px_105px] md:items-center">
                                  <div className="flex min-w-0 items-start gap-3">
                                    <span className="mt-0.5 w-5 shrink-0 text-xs tabular-nums text-stone-400">
                                      {index + 1}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] uppercase tracking-wider text-stone-500">
                                        <span>{PAGE_TYPES[row.type]}</span>
                                        {row.publishedAt && (
                                          <>
                                            <span className="text-stone-300">
                                              ·
                                            </span>
                                            <time dateTime={row.publishedAt}>
                                              {formatDate(
                                                row.publishedAt,
                                                true
                                              )}
                                            </time>
                                          </>
                                        )}
                                      </div>
                                      {href ? (
                                        <a
                                          href={href}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="group inline-flex max-w-full items-start gap-1.5 font-serif text-lg font-bold leading-snug text-stone-900 hover:text-primary"
                                        >
                                          <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                            {row.title || row.path}
                                          </span>
                                          <ArrowUpRight className="mt-1 h-3.5 w-3.5 shrink-0 text-stone-400 group-hover:text-primary" />
                                          <span className="sr-only">
                                            Abrir noutra aba
                                          </span>
                                        </a>
                                      ) : (
                                        <p className="break-words font-serif text-lg font-bold [overflow-wrap:anywhere]">
                                          {row.title || row.path}
                                        </p>
                                      )}
                                      <p className="mt-1.5 break-words text-xs leading-relaxed text-stone-500">
                                        {row.author || "Autor não identificado"}
                                        {row.categories.length
                                          ? ` · ${row.categories.join(" / ")}`
                                          : ""}
                                      </p>
                                      <p className="mt-1 break-all text-[11px] leading-relaxed text-stone-400">
                                        {row.path}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="ml-8 flex items-baseline justify-between gap-3 md:ml-0 md:block md:text-right">
                                    <span className="text-xs text-stone-500 md:hidden">
                                      Visualizações
                                    </span>
                                    <div>
                                      <span className="text-base font-semibold tabular-nums text-stone-900">
                                        {numberFormat.format(row.pageviews)}
                                      </span>
                                      <p className="mt-0.5 inline pl-2 text-xs tabular-nums text-stone-500 md:block md:pl-0">
                                        {percentOf(
                                          row.pageviews,
                                          data.totals.pageviews
                                        )}
                                      </p>
                                    </div>
                                  </div>
                                  <div className="ml-8 flex items-baseline justify-between gap-3 md:ml-0 md:block md:text-right">
                                    <span className="text-xs text-stone-500 md:hidden">
                                      Visitantes medidos¹
                                    </span>
                                    <span className="text-sm tabular-nums text-stone-600">
                                      {row.visitors === null
                                        ? "—"
                                        : numberFormat.format(row.visitors)}
                                    </span>
                                  </div>
                                </div>
                                <div className="ml-8 mt-3 flex flex-wrap items-center justify-between gap-2">
                                  <div className="h-1 w-20 overflow-hidden rounded-full bg-stone-100">
                                    <div
                                      className="h-full rounded-full bg-stone-400"
                                      style={{
                                        width: `${Math.min(100, data.totals.pageviews ? (row.pageviews / data.totals.pageviews) * 100 : 0)}%`,
                                      }}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setLocal(EMPTY_LOCAL);
                                      applyFilters({
                                        ...applied,
                                        path: row.path,
                                        pathMode: "exact",
                                      });
                                    }}
                                    className="inline-flex items-center gap-1 text-[11px] text-stone-500 hover:text-primary"
                                  >
                                    <Filter className="h-3 w-3" />
                                    Ver audiência desta página
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                      </ol>
                    ) : (
                      <div className="px-5 py-12 text-center">
                        <Search className="mx-auto h-5 w-5 text-stone-400" />
                        <p className="mt-3 text-sm text-stone-600">
                          {hasLocalFilters
                            ? "Nenhuma das páginas recebidas corresponde a estes filtros."
                            : "Sem páginas registadas neste período e segmento."}
                        </p>
                        {hasLocalFilters && (
                          <button
                            type="button"
                            onClick={() => setLocal(EMPTY_LOCAL)}
                            className="mt-3 text-sm text-primary underline underline-offset-4"
                          >
                            Limpar filtros do ranking
                          </button>
                        )}
                      </div>
                    )}
                    {filteredPages.length > visibleCount && (
                      <div className="border-t border-gray-100 px-4 py-4 text-center">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setVisibleCount((count) => count + 25)}
                        >
                          Mostrar mais{" "}
                          {Math.min(25, filteredPages.length - visibleCount)}{" "}
                          páginas
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                    <OtherRow
                      ranking={data.pages}
                      total={data.totals.pageviews}
                      filtered={hasLocalFilters}
                    />
                    <RankingCoverage
                      ranking={data.pages}
                      total={data.totals.pageviews}
                      localFiltered={hasLocalFilters}
                    />
                  </>
                ) : (
                  selectedRanking && (
                    <>
                      <p className="border-b border-gray-100 px-4 py-3 text-xs leading-relaxed text-stone-500 md:px-5">
                        Selecciona uma linha para aplicar esse segmento a todo o
                        painel. As percentagens usam o total de visualizações da
                        consulta.
                      </p>
                      {selectedRanking.rows.length ? (
                        <ol className="divide-y divide-gray-100">
                          {selectedRanking.rows
                            .slice(0, visibleCount)
                            .map((row, index) => (
                              <li key={row.key}>
                                <button
                                  type="button"
                                  onClick={() => filterByDimension(row)}
                                  disabled={!row.key && tab !== "referrers"}
                                  className="group grid w-full min-w-0 grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 text-left transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stone-700 disabled:cursor-default md:px-5"
                                >
                                  <span className="text-xs tabular-nums text-stone-400">
                                    {index + 1}
                                  </span>
                                  <div className="min-w-0">
                                    <p className="break-words text-sm font-medium text-stone-800 [overflow-wrap:anywhere]">
                                      {row.label ||
                                        (tab === "referrers"
                                          ? "Directo / origem não identificada"
                                          : "Não identificado")}
                                    </p>
                                    <div className="mt-2 h-1 max-w-xs overflow-hidden rounded-full bg-stone-100">
                                      <div
                                        className="h-full rounded-full bg-stone-400 group-hover:bg-primary"
                                        style={{
                                          width: `${Math.min(100, data.totals.pageviews ? (row.pageviews / data.totals.pageviews) * 100 : 0)}%`,
                                        }}
                                      />
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <p className="text-sm font-semibold tabular-nums">
                                      {numberFormat.format(row.pageviews)}
                                    </p>
                                    <p className="mt-1 text-xs tabular-nums text-stone-500">
                                      {percentOf(
                                        row.pageviews,
                                        data.totals.pageviews
                                      )}
                                    </p>
                                  </div>
                                </button>
                              </li>
                            ))}
                        </ol>
                      ) : (
                        <p className="px-5 py-12 text-center text-sm text-stone-500">
                          Sem resultados para esta dimensão no segmento
                          seleccionado.
                        </p>
                      )}
                      {selectedRanking.rows.length > visibleCount && (
                        <div className="border-t border-gray-100 p-4 text-center">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              setVisibleCount((count) => count + 25)
                            }
                          >
                            Mostrar mais
                            <ChevronDown className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                      <OtherRow
                        ranking={selectedRanking}
                        total={data.totals.pageviews}
                      />
                      <RankingCoverage
                        ranking={selectedRanking}
                        total={data.totals.pageviews}
                        localFiltered={false}
                      />
                    </>
                  )
                )}
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-stone-500">
              ¹ Visitantes estimados por página. A mesma pessoa pode visitar
              várias páginas. Os valores das linhas não devem ser somados para
              obter o total de visitantes.
            </p>
          </section>

          <section className="mt-8 border-t border-gray-200 pt-6">
            <details>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-serif text-lg font-bold">
                <span>Como ler estes dados</span>
                <ChevronDown className="h-4 w-4 text-stone-500" />
              </summary>
              <div className="mt-4 grid gap-5 text-sm leading-relaxed text-stone-600 md:grid-cols-2">
                <div>
                  <h3 className="font-semibold text-stone-800">
                    Medição e comparação
                  </h3>
                  <p className="mt-1">
                    As visualizações são eventos medidos pelo Web Analytics.
                    Pedidos ao servidor, carregamentos de imagens e visitas de
                    pessoas não são a mesma medida. Bloqueios de scripts e
                    falhas de recolha podem reduzir os registos.
                  </p>
                  <p className="mt-2">
                    Os visitantes são uma estimativa da fonte para cada
                    consulta. Não se somam visitantes de páginas, dias ou
                    segmentos. A comparação usa os mesmos filtros no período
                    anterior equivalente. Períodos completos comparam o mesmo
                    número de dias de calendário. Num período em curso, os
                    dados terminam na última hora completa e o corte é indicado
                    à hora de Lisboa. A comparação usa a mesma duração, até ao
                    limite do período anterior. A hora em curso fica de fora.
                  </p>
                  <p className="mt-2">
                    A{" "}
                    <a
                      href="https://vercel.com/docs/analytics/privacy-policy"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary underline underline-offset-4"
                    >
                      Vercel descarta a identificação da visita ao fim de 24
                      horas
                    </a>
                    , pelo que os visitantes medidos num mês não equivalem a
                    pessoas únicas nesse mês.
                  </p>
                </div>
                <div>
                  <h3 className="font-semibold text-stone-800">
                    Histórico e classificação editorial
                  </h3>
                  <p className="mt-1">
                    {effectiveStart
                      ? `Início conhecido da recolha: ${formatDate(effectiveStart, true)}. `
                      : "O início da recolha ainda não está confirmado. "}
                    A disponibilidade do histórico depende dos dados conservados
                    pela fonte. A ausência de registos antigos não prova
                    ausência de visitas.
                  </p>
                  <p className="mt-2">
                    Títulos, autores e rubricas resultam do cruzamento das
                    páginas recebidas com o arquivo editorial. Nesta consulta,{" "}
                    {numberFormat.format(data.coverage.metadataResolved)} de{" "}
                    {numberFormat.format(data.coverage.metadataRequested)}{" "}
                    referências tiveram correspondência editorial. Páginas por
                    classificar mantêm o caminho original.
                  </p>
                </div>
              </div>
            </details>
          </section>
          <footer className="mt-6 flex flex-col justify-between gap-3 border-t border-gray-200 py-5 text-xs leading-relaxed text-stone-500 sm:flex-row">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Globe2 className="h-3.5 w-3.5" />
              <span>Fonte: {data.source.provider}</span>
              <span className="text-stone-300">·</span>
              {data.source.dashboardUrl.startsWith("https://vercel.com/") ? (
                <a
                  href={data.source.dashboardUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-stone-800"
                >
                  Consultar na Vercel
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              ) : null}
            </p>
            <p className="flex flex-wrap items-center gap-1.5">
              {data.source.snapshotStored && (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Cópia desta consulta guardada</span>
                  <span className="text-stone-300">·</span>
                </>
              )}
              <span>
                {data.source.cache === "live"
                  ? "Consulta à fonte"
                  : "Dados em cache"}
              </span>
            </p>
          </footer>
        </div>
      )}
    </div>
  );
}
