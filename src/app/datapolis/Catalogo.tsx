"use client";
import { complementos } from "@/projectos/complementos";
import { DataActualizacao } from "@/components/projectos/DataActualizacao";
import { useState, useEffect, useRef, type CSSProperties } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import {
  PROJECTOS,
  SECCOES_PROJECTOS,
  projectoHref,
  type Projecto,
} from "@/projectos/registry";
import { ProjectoIcon } from "@/projectos/icons";
import { projectMarks, sectionMark } from "./catalogueMarks";

const groups = [
  ...Object.entries(SECCOES_PROJECTOS).map(([id, s]) => ({
    id,
    title: s.title,
  })),
  { id: "outros", title: "Outros projectos" },
]
  .map((g) => ({
    ...g,
    items: PROJECTOS.filter((p) => (p.seccao ?? "outros") === g.id),
  }))
  .filter((g) => g.items.length);
function normalise(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function SectionIcon({ id, size = 19 }: { id: string; size?: number }) {
  const [Icon, accent] = sectionMark(id);
  return (
    <Icon
      aria-hidden
      size={size}
      strokeWidth={2}
      style={{ color: accent }}
      className="shrink-0 group-aria-pressed:!text-white"
    />
  );
}

function CatalogueCard({ project, hit }: { project: Projecto; hit?: string }) {
  const [Icon, accent, tint] = projectMarks[project.slug] ?? [
    null,
    project.color,
    `color-mix(in srgb, ${project.color} 12%, white)`,
  ];
  return (
    <a
      href={projectoHref(project)}
      style={{ "--accent": accent, "--tint": tint } as CSSProperties}
      className="@container group grid min-w-0 scroll-mt-24 grid-cols-1 content-start gap-4 rounded-lg border border-[color:color-mix(in_srgb,var(--accent)_24%,white)] bg-[var(--tint)] bg-gradient-to-br from-[var(--tint)] to-white/40 p-4 transition-[border-color,box-shadow] hover:border-[color:var(--accent)] hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] min-[360px]:p-5 md:row-span-2 md:grid-rows-subgrid md:last:odd:col-span-2 xl:p-6"
    >
      <div className="flex items-center gap-2 @[18rem]:gap-3 @[21rem]:gap-4">
        <span
          aria-hidden
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--accent)] text-white shadow-sm @[21rem]:h-12 @[21rem]:w-12"
        >
          {Icon ? (
            <Icon size={27} strokeWidth={1.8} />
          ) : (
            <ProjectoIcon name={project.icon} size={27} strokeWidth={1.8} />
          )}
        </span>
        <h3 className="my-0 min-w-0 flex-1 text-balance font-serif text-xl font-bold tracking-tight text-stone-950 [overflow-wrap:anywhere] group-hover:underline group-hover:decoration-[var(--accent)] group-hover:decoration-1 group-hover:underline-offset-4 @[18rem]:text-[1.375rem] @[21rem]:text-2xl">
          {project.title}
        </h3>
        <ArrowUpRight
          aria-hidden
          size={21}
          className="shrink-0 text-[color:var(--accent)] motion-safe:transition-transform motion-safe:group-hover:-translate-y-0.5 motion-safe:group-hover:translate-x-0.5"
        />
      </div>
      <div>
        <p className="text-[15px] leading-relaxed text-stone-700">
          {project.description}
        </p>
        <DataActualizacao slug={project.slug} />
        {hit && (
          <div className="mt-3 border-l-2 border-[color:var(--accent)] pl-3 text-sm [overflow-wrap:anywhere]">
            <strong className="block text-xs uppercase tracking-wide text-stone-800">
              Encontrado na base
            </strong>
            {hit}
          </div>
        )}
      </div>
    </a>
  );
}

export function Catalogo() {
  const toolbar = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState("");
  const term = query.trim();
  const deep = /[a-z0-9]{3}/.test(normalise(term));
  const [results, setResults] = useState<{
    term: string;
    hits: Record<string, string>;
    unavailable: string[];
    error?: boolean;
  }>();
  const current = deep && results?.term === term ? results : undefined;
  const waiting = deep && !current;
  useEffect(() => {
    if (!deep) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          "/datapolis/pesquisa?q=" + encodeURIComponent(term),
          { signal: controller.signal }
        );
        if (!res.ok) throw Error();
        const data = await res.json();
        if (!controller.signal.aborted) setResults({ ...data, term });
      } catch {
        if (!controller.signal.aborted)
          setResults({ term, hits: {}, unavailable: [], error: true });
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, deep]);
  const words = normalise(query).split(/\s+/);
  function extra(slug:string) {
    const c = complementos[slug];
    if (!deep || !c) return undefined;
    return [c.n,...c.r.map(row=>row.filter(v=>!v.startsWith("https://")).join(" · "))].find(line=>words.every(w=>normalise(line).includes(w)));
  }
  const matches = groups.map((g) => ({
    ...g,
    items: g.items.filter((p) => {
      const haystack = normalise(
        [g.title, p.title, p.kicker, p.description, p.slug].join(" ")
      );
      return (
        !!current?.hits[p.slug] || !!extra(p.slug) ||
        words.every((word) => haystack.includes(word))
      );
    }),
  }));
  const visible = matches.filter(
    (g) => g.items.length && (!section || section === g.id)
  );
  const count = visible.reduce((n, g) => n + g.items.length, 0);
  function reset() {
    setSection("");
    setQuery("");
  }
  return (
    <>
      <div
        id="catalogo"
        ref={toolbar}
        className="flex scroll-mt-24 flex-wrap items-center justify-between gap-3 border-b border-stone-300 py-4"
      >
        <div className="flex flex-wrap items-baseline gap-x-5 gap-y-2">
          <h2 className="font-serif text-3xl font-bold tracking-tight">
            Catálogo
          </h2>
          <div
            aria-live="polite"
            className="flex flex-wrap items-center gap-3 text-sm font-semibold"
          >
            <span>
              {waiting
                ? "A pesquisar…"
                : count + (count === 1 ? " projecto" : " projectos")}
            </span>
            <span className="border-l border-stone-300 pl-3 text-stone-600">
              {visible.length} {visible.length === 1 ? "secção" : "secções"}
            </span>
            {(query || section) && (
              <button onClick={reset} className="text-[#ae0010] underline">
                Limpar filtros
              </button>
            )}
          </div>
        </div>
        <label className="flex w-full items-center gap-3 rounded-md border border-stone-300 bg-white px-3 focus-within:border-black sm:w-96">
          <Search size={19} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Pesquisar projectos e temas nas bases de dados"
            placeholder="Pesquisar temas nas bases de dados"
            maxLength={120}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base outline-none placeholder:text-stone-500"
          />
        </label>
        <div className="relative w-full lg:hidden">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
            <SectionIcon id={section} />
          </span>
          <select
            aria-label="Filtrar por secção"
            className="w-full rounded-md border border-stone-300 bg-white p-3 pl-10"
            value={section}
            onChange={(e) => setSection(e.target.value)}
          >
            <option value="">Todas as secções</option>
            {matches.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title} ({g.items.length})
              </option>
            ))}
          </select>
        </div>
      </div>
      {deep && (
        <div role="status" className="mt-3 text-sm text-stone-700">
          {waiting ? (
            "A pesquisar nos conteúdos das bases de dados…"
          ) : current?.error ? (
            "Pesquisa interna indisponível. A mostrar apenas o catálogo."
          ) : (
            <>
              Pesquisa nos títulos, descrições e registos públicos indexados.{" "}
              {current?.unavailable.length ? (
                <details className="mt-1">
                  <summary className="cursor-pointer text-red-800">
                    Cobertura parcial · {current.unavailable.length}{" "}
                    {current.unavailable.length === 1 ? "base" : "bases"} com
                    falhas de leitura
                  </summary>
                  {PROJECTOS.filter((p) => current.unavailable.includes(p.slug))
                    .map((p) => p.title)
                    .join(" · ")}
                </details>
              ) : null}
            </>
          )}
        </div>
      )}
      <div className="grid gap-8 pt-6 lg:grid-cols-[244px_minmax(0,1fr)] xl:gap-10">
        <aside
          aria-label="Filtrar por secção"
          className="top-24 hidden self-start lg:block lg:[@media(min-height:45rem)]:sticky"
        >
          {[
            {
              id: "",
              title: "Todas as secções",
              items: matches.flatMap((g) => g.items),
            },
            ...matches,
          ].map((g) => (
            <button
              key={g.id}
              aria-pressed={section === g.id}
              onClick={() => {
                setSection(g.id);
                // Keep the new results in view when filtering from the sticky rail.
                toolbar.current?.scrollIntoView({ block: "nearest" });
              }}
              className="group flex min-h-11 w-full scroll-mt-24 items-center gap-3 rounded-md px-3 py-3 text-left text-sm font-medium text-stone-800 hover:bg-white focus-visible:outline-offset-2 aria-pressed:bg-stone-900 aria-pressed:font-bold aria-pressed:text-white"
            >
              <SectionIcon id={g.id} />
              {g.title}
              <span className="ml-auto text-xs font-semibold tabular-nums text-stone-600 group-aria-pressed:text-white">
                {g.items.length}
              </span>
            </button>
          ))}
        </aside>
        <div className="min-w-0 space-y-10">
          {!count && !waiting && (
            <p>
              Sem resultados nos conteúdos consultados. Experimente outro termo
              ou limpe os filtros.
            </p>
          )}
          {visible.map((g) => (
            <section key={g.id} aria-labelledby={g.id}>
              <h2
                id={g.id}
                style={{ color: sectionMark(g.id)[1] }}
                className="mb-4 flex scroll-mt-32 items-center gap-3 font-sans text-sm font-bold uppercase tracking-[.13em] after:h-px after:flex-1 after:bg-current after:opacity-30"
              >
                <SectionIcon id={g.id} size={24} />
                {g.id === "outros" ? (
                  g.title
                ) : (
                  <a className="hover:underline" href={"/projectos/" + g.id}>
                    {g.title}
                  </a>
                )}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {g.items.map((p) => (
                  <CatalogueCard
                    key={p.slug}
                    project={p}
                    hit={current?.hits[p.slug] ?? extra(p.slug)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
