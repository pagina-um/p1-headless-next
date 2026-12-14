"use client";
import { useState, useEffect } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import {
  PROJECTOS,
  SECCOES_PROJECTOS,
  projectoHref,
} from "@/projectos/registry";
import { ProjectoIcon } from "@/projectos/icons";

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
export function Catalogo() {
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
  const matches = groups.map((g) => ({
    ...g,
    items: g.items.filter((p) => {
      const haystack = normalise(
        [g.title, p.title, p.kicker, p.description, p.slug].join(" ")
      );
      return (
        !!current?.hits[p.slug] ||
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-300 py-4">
        <div
          aria-live="polite"
          className="flex items-center gap-3 text-sm font-semibold"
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
        <label className="flex w-full items-center gap-3 rounded border border-stone-300 bg-stone-50 px-3 focus-within:border-black sm:w-96">
          <Search size={19} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Pesquisar projectos e temas nas bases de dados"
            placeholder="Pesquisar temas nas bases de dados"
            maxLength={120}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base outline-none"
          />
        </label>
        <select
          aria-label="Filtrar por secção"
          className="w-full rounded border border-stone-300 bg-white p-3 lg:hidden"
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
      <div className="grid gap-8 pt-6 lg:grid-cols-[235px_1fr] lg:gap-12">
        <aside
          aria-label="Filtrar por secção"
          className="hidden self-start lg:block"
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
              onClick={() => setSection(g.id)}
              className="flex w-full justify-between border-b border-stone-200 px-3 py-3 text-left text-sm hover:bg-stone-100 aria-pressed:bg-stone-900 aria-pressed:font-bold aria-pressed:text-white"
            >
              {g.title}
              <span className="tabular-nums">{g.items.length}</span>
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
                className="mb-4 flex scroll-mt-32 items-center gap-3 text-sm font-bold uppercase tracking-[.14em] text-[#ae0010] before:h-[3px] before:w-8 before:bg-[#e10012]"
              >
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
                  <a
                    key={p.slug}
                    href={projectoHref(p)}
                    className={
                      "group flex items-start gap-4 border border-stone-200 p-5 transition-colors hover:border-stone-500 focus-visible:outline-2 sm:p-6 " +
                      (g.items.length === 1
                        ? "bg-stone-50 md:col-span-2"
                        : "bg-white")
                    }
                  >
                    <ProjectoIcon
                      name={p.icon}
                      size={30}
                      strokeWidth={1.6}
                      color={p.colorDark}
                      className="hidden shrink-0 sm:block"
                    />
                    <div className="min-w-0 flex-1">
                      <h3 className="flex items-start justify-between gap-2 font-serif text-2xl font-bold leading-tight text-stone-900 group-hover:text-[#ae0010]">
                        {p.title}
                        <ArrowUpRight
                          className="mt-1 shrink-0"
                          size={18}
                          aria-hidden
                        />
                      </h3>
                      <p className="mt-2 text-[15px] leading-relaxed text-stone-600">
                        {p.description}
                      </p>
                      {current?.hits[p.slug] && (
                        <div className="mt-3 border-l-2 border-[#ae0010] pl-3 text-sm [overflow-wrap:anywhere]">
                          <strong className="block text-xs uppercase tracking-wide text-[#ae0010]">
                            Encontrado na base
                          </strong>
                          {current.hits[p.slug]}
                        </div>
                      )}
                    </div>
                  </a>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
