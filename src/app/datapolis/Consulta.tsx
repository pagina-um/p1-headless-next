"use client";
import { useEffect, useState, useRef } from "react";
import type { Entry, Plan, Project } from "./perguntas/modelo";

const labels: Record<Plan["op"], string> = {
  ultimo: "Valor ou registo mais recente",
  maximo: "Máximo",
  minimo: "Mínimo",
  comparar: "Comparar",
  diferenca: "Diferença",
  listar: "Listar observações",
  contar: "Contar registos",
  somar: "Somar",
};
const field =
  "mt-1 block w-full min-w-0 rounded border border-stone-400 bg-white px-2 py-2 text-base";
type Page = {
  projects: Project[];
  entries: (Entry & {
    counterpart?: { id: string; project: string; title: string };
  })[];
  total: number;
};
export function Consulta({
  preset,
  ask,
  busy,
}: {
  ask: (s: string, p: Plan) => Promise<void>;
  busy: boolean;
  preset?: { project: string; id: string; year: string };
}) {
  const [open, show] = useState(false),
    [project, select] = useState(""),
    [query, search] = useState(""),
    [page, setPage] = useState(0),
    [index, setIndex] = useState<Page>(),
    [id, choose] = useState(""),
    [state, status] = useState(""),
    [op, operation] = useState<Plan["op"]>("listar");
  const area = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!preset) return;
    show(true);
    select(preset.project);
    search(preset.id);
    choose(preset.project + "/" + preset.id);
    setPage(0);
    operation("listar");
    if (area.current) {
      area.current.open = true;
      area.current.scrollIntoView({ block: "start" });
    }
  }, [preset]);
  useEffect(() => {
    if (!open) return;
    const ctrl = new AbortController();
    status("A consultar o catálogo…");
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({
          project,
          query,
          page: String(page),
        });
        const res = await fetch("/datapolis/perguntas?" + params, {
          signal: ctrl.signal,
        });
        if (!res.ok) throw Error();
        const data: Page = await res.json();
        if (!ctrl.signal.aborted) {
          setIndex(data);
          status("");
        }
      } catch {
        if (!ctrl.signal.aborted)
          status(
            "Não foi possível consultar o catálogo. Volta a abrir a pesquisa."
          );
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [open, page, project, query]);
  const entry = index?.entries.find(
    (e) => e.project + "/" + e.id === id && (!project || project === e.project)
  );
  const columns = entry?.columns ?? [];
  const numeric = columns
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c[1] === "number");
  const text = columns
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => c[1] === "text");
  function reset(n = 0) {
    setPage(n);
    choose("");
    operation("listar");
  }
  const count = index?.total ?? 0;
  return (
    <details
      ref={area}
      onToggle={(e) => show(e.currentTarget.open)}
      className="mt-3 border-t border-stone-300 pt-3 text-sm text-stone-900"
    >
      <summary className="cursor-pointer font-semibold text-[#9d0010]">
        Consultar por base, indicador e período
      </summary>
      {open && (
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0">
              Base de dados
              <select
                className={field}
                value={project}
                onChange={(e) => {
                  select(e.target.value);
                  search("");
                  reset();
                }}
              >
                <option value="">Todos os projectos</option>
                {index?.projects.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0">
              Nome ou código do indicador
              <input
                className={field}
                value={query}
                maxLength={100}
                onChange={(e) => {
                  search(e.target.value);
                  reset();
                }}
                placeholder="Filtrar séries e quadros"
              />
            </label>
          </div>
          <div role="status">
            {state ||
              (project || query.trim()
                ? count
                  ? page * 60 +
                    1 +
                    " a " +
                    Math.min(count, (page + 1) * 60) +
                    " de " +
                    count.toLocaleString("pt-PT") +
                    " resultados"
                  : "Sem correspondência no catálogo disponível."
                : "")}
          </div>
          {(project || query.trim()) && !!count && !state && (
            <>
              <label className="block">
                Série ou quadro
                <select
                  value={id}
                  onChange={(e) => {
                    choose(e.target.value);
                    operation("listar");
                  }}
                  className={field}
                >
                  <option value="">Escolher série ou quadro</option>
                  {index?.entries.map((e) => (
                    <option
                      value={e.project + "/" + e.id}
                      key={e.project + "/" + e.id}
                    >
                      {project
                        ? ""
                        : (index.projects.find((p) => p.slug === e.project)
                            ?.title ?? e.project) + " · "}
                      {e.title} · {e.id}
                    </option>
                  ))}
                </select>
              </label>
              {count > 60 && (
                <div className="flex gap-4">
                  <button
                    type="button"
                    className="underline disabled:opacity-50"
                    disabled={!page}
                    onClick={() => reset(page - 1)}
                  >
                    Anteriores
                  </button>
                  <button
                    type="button"
                    className="underline disabled:opacity-50"
                    disabled={(page + 1) * 60 >= count}
                    onClick={() => reset(page + 1)}
                  >
                    Seguintes
                  </button>
                </div>
              )}
              {entry && (
                <form
                  key={id}
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const data = new FormData(event.currentTarget);
                    const get = (k: string) => String(data.get(k) ?? "").trim();
                    const filters = text.flatMap(({ i }) =>
                      get("c" + i)
                        .split("|")
                        .map((v) => v.trim())
                        .filter(Boolean)
                        .map((value) => ({ column: i, value }))
                    );
                    const from = get("from"),
                      to = get("to") || from;
                    const other =
                      op === "comparar" && get("cross")
                        ? entry.counterpart
                        : undefined;
                    void ask(
                      other ? entry.title + " · " + other.title : entry.title,
                      {
                        project: entry.project,
                        id: entry.id,
                        op,
                        column: Number(get("metric") || -1),
                        from,
                        to,
                        filters,
                        other: other?.id ?? "",
                        otherProject: other?.project ?? "",
                      }
                    );
                  }}
                >
                  <p className="font-semibold">
                    {entry.title}
                    {entry.unit ? " · " + entry.unit : ""}
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="min-w-0">
                      Operação
                      <select
                        className={field}
                        value={op}
                        onChange={(e) =>
                          operation(e.target.value as Plan["op"])
                        }
                      >
                        {(
                          entry.allowed ?? [
                            "listar",
                            "ultimo",
                            "maximo",
                            "minimo",
                            "comparar",
                            "contar",
                          ]
                        ).map((v) => (
                          <option key={v} value={v}>
                            {labels[v as Plan["op"]]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {!!numeric.length && (
                      <label className="min-w-0">
                        Medida
                        <select name="metric" className={field}>
                          {numeric.map(({ c, i }) => (
                            <option value={i} key={i}>
                              {c[0]} {c[2]}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {(entry.kind === "series" ||
                      columns.some((c) => c[1] === "date")) && (
                      <>
                        <label>
                          Período inicial
                          <input
                            name="from"
                            defaultValue={
                              preset && id === preset.project + "/" + preset.id
                                ? preset.year
                                : ""
                            }
                            className={field}
                            maxLength={10}
                            placeholder="2024 ou 2024-01"
                          />
                        </label>
                        <label>
                          Período final
                          <input
                            name="to"
                            className={field}
                            maxLength={10}
                            placeholder="Igual ao inicial"
                          />
                        </label>
                      </>
                    )}
                  </div>
                  {!!text.length && (
                    <details open={text.length <= 5}>
                      <summary className="cursor-pointer font-semibold">
                        Filtros por campo
                      </summary>
                      <p className="mt-2">
                        Usa até cinco filtros. Para comparar duas entidades no
                        mesmo campo, separa os nomes com |.
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {text.map(({ c, i }) => (
                          <label key={i}>
                            {c[0]}
                            <input
                              maxLength={100}
                              name={"c" + i}
                              className={field}
                              placeholder={
                                entry.id === "diagnosticos-unidades"
                                  ? (
                                      {
                                        0: "ULS de Santa Maria",
                                        2: "I21",
                                        3: "ICD-10-CM",
                                        4: "D1 ou D1–D10",
                                        5: "Todos ou com validade estatística",
                                      } as Record<number, string>
                                    )[i]
                                  : ""
                              }
                            />
                          </label>
                        ))}
                      </div>
                    </details>
                  )}
                  {op === "comparar" && entry.counterpart && (
                    <label className="flex items-start gap-2 text-sm">
                      <input name="cross" type="checkbox" className="mt-1" />
                      <span>
                        Conferir a mesma série em {entry.counterpart.title}. As
                        duas edições usam o mesmo indicador de origem.
                      </span>
                    </label>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded bg-stone-900 px-4 py-2 text-base font-semibold text-white disabled:opacity-60"
                  >
                    Consultar dados
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      )}
    </details>
  );
}
