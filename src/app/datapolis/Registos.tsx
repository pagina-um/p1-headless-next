"use client";
import { Arquivo } from "./registos/Arquivo";
import { useEffect, useRef, useState } from "react";
import { num, type Project, type Entry } from "./perguntas/modelo";
import {
  columns,
  contracts,
  withDetails,
  contractSheet,
  matchModes,
  type Batch,
  type Filter,
  type Hit,
  type Query,
  type Result,
  type Scan,
} from "./registos/tipos";
const field =
  "mt-1 block w-full min-w-0 rounded border border-stone-400 bg-white p-2 text-sm text-stone-900";
const button =
  "rounded border border-stone-400 bg-white px-3 py-2 font-semibold text-stone-900 hover:border-black disabled:opacity-40";
const primary =
  "rounded bg-[#9d0010] px-4 py-2 font-semibold text-white hover:bg-black disabled:opacity-40";
const empty = (): Query => ({
  project: "",
  id: "",
  filters: [],
  keys: [],
  native: "",
  part: 0,
  year: "",
});
const filter = (): Filter => ({ column: -1, value: "", mode: "contains" });
type Options = { projects: Project[]; total: number; entries: Entry[] };
async function ask<T>(body: unknown, signal: AbortSignal): Promise<T> {
  const res = await fetch("/datapolis/registos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.headers.get("content-type")?.includes("application/json"))
    throw Error("A consulta foi interrompida. Tente de novo.");
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Não foi possível consultar a fonte.");
  return data;
}
function Selector({
  label,
  q,
  change,
  projects,
  join,
}: {
  label: string;
  q: Query;
  change: (v: Query) => void;
  projects: Project[];
  join: boolean;
}) {
  const [term, search] = useState(q.id),
    [page, move] = useState(0),
    [options, set] = useState<Options>(),
    [state, status] = useState("");
  const project = q.project;
  useEffect(() => {
    set(undefined);
    if (!project) {
      status("");
      return;
    }
    const ac = new AbortController();
    status("A consultar o catálogo…");
    const timer = setTimeout(async () => {
      try {
        const r = await fetch(
          "/datapolis/perguntas?" +
            new URLSearchParams({
              registos: "1",
              project,
              query: term,
              page: String(page),
            }),
          { signal: ac.signal }
        );
        if (!r.ok) throw Error();
        const data: Options = await r.json();
        if (!ac.signal.aborted) {
          set(data);
          status(
            data.total
              ? num(data.total) + " quadros e séries"
              : "Sem correspondências."
          );
        }
      } catch {
        if (!ac.signal.aborted)
          status("Catálogo indisponível. Volte a seleccionar a base.");
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      ac.abort();
    };
  }, [term, project, page]);
  const entry = options?.entries.find((e) => e.id === q.id);
  const cs = entry
    ? columns(
        entry.id === contracts.id
          ? withDetails(q.native)
            ? contractSheet
            : contracts
          : entry
      )
    : [];
  function update(values: Partial<Query>) {
    change({ ...q, part: 0, ...values });
  }
  function reset(v: string, n = 0) {
    search(v);
    move(n);
    change({ ...empty(), project });
  }
  return (
    <fieldset className="min-w-0 space-y-3 rounded border border-stone-300 bg-stone-50 p-4">
      <legend className="px-1 font-bold">Base {label}</legend>
      <label className="block">
        Projecto {label}
        <select
          className={field}
          value={project}
          onChange={(e) => {
            search("");
            move(0);
            change({ ...empty(), project: e.target.value });
          }}
        >
          <option value="">Escolha a base</option>
          {projects.map((p) => (
            <option key={p.slug} value={p.slug}>
              {p.title}
            </option>
          ))}
        </select>
      </label>
      {project && (
        <>
          <label className="block">
            Procurar quadro, campo ou série em {label}
            <input
              className={field}
              value={term}
              maxLength={100}
              onChange={(e) => reset(e.target.value)}
              placeholder="Título ou código do indicador"
            />
          </label>
          <div
            className="flex flex-wrap items-center gap-2 text-xs"
            aria-live="polite"
          >
            {state}
            {options && options.total > 60 && (
              <>
                <button
                  className={button}
                  disabled={!page}
                  onClick={() => reset(term, page - 1)}
                >
                  Anteriores
                </button>
                {page + 1} / {Math.ceil(options.total / 60)}
                <button
                  className={button}
                  disabled={(page + 1) * 60 >= options.total}
                  onClick={() => reset(term, page + 1)}
                >
                  Seguintes
                </button>
              </>
            )}
          </div>
          <label className="block">
            Quadro ou série {label}
            <select
              className={field}
              value={q.id}
              onChange={(e) =>
                change({ ...empty(), project, id: e.target.value })
              }
            >
              <option value="">Escolha o quadro</option>
              {options?.entries.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title} · {e.id}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {entry && (
        <>
          <p className="break-words font-semibold">{entry.title}</p>
          {entry.id === contracts.id && (
            <label className="block">
              Filtrar na fonte por contrato, NIPC ou texto
              <input
                className={field}
                value={q.native}
                maxLength={160}
                onChange={(e) =>
                  update({
                    native: e.target.value,
                    filters: q.filters.filter((f) => f.column < 15),
                    keys: q.keys.filter((i) => i < 15),
                  })
                }
              />
              <span className="text-xs">
                Em branco, pode consultar as 36 colunas por bloco. Um número de
                contrato abre a ficha. Um NIPC ou texto pesquisa a lista
                resumida de 15 colunas na fonte O Estado Compra.
              </span>
            </label>
          )}
          <div className="grid grid-cols-2 gap-3">
            {cs.some((c) => c[1] === "date") && (
              <label>
                Ano {label} (opcional)
                <input
                  className={field}
                  value={q.year}
                  maxLength={4}
                  inputMode="numeric"
                  placeholder="AAAA"
                  onChange={(e) =>
                    update({ year: e.target.value.replace(/\D/g, "") })
                  }
                />
              </label>
            )}
            <label>
              Parte {label}
              <input
                type="number"
                min={1}
                className={field}
                value={q.part + 1}
                onChange={(e) =>
                  update({ part: Math.max(0, Math.floor(+e.target.value) - 1) })
                }
              />
            </label>
          </div>
          {q.filters.map((f, i) => {
            function set(values: Partial<Filter>) {
              update({
                filters: q.filters.map((v, j) =>
                  j === i ? { ...v, ...values } : v
                ),
              });
            }
            return (
              <div key={i} className="border-t border-stone-300 pt-2">
                <label>
                  Campo {i + 1} de {label}
                  <select
                    className={field}
                    value={f.column}
                    onChange={(e) => set({ column: +e.target.value })}
                  >
                    <option value={-1}>Todos os campos</option>
                    {cs.map(([name], j) => (
                      <option key={j} value={j}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="mt-1 flex flex-wrap items-end gap-2">
                  <select
                    aria-label={"Condição " + label + (i + 1)}
                    className={field + " flex-1"}
                    value={f.mode}
                    onChange={(e) =>
                      set({ mode: e.target.value as Filter["mode"] })
                    }
                  >
                    {Object.entries(matchModes).map(([v, n]) => (
                      <option key={v} value={v}>
                        {n}
                      </option>
                    ))}
                  </select>
                  {!["empty", "filled"].includes(f.mode) && (
                    <input
                      aria-label={"Valor " + label + (i + 1)}
                      className={field + " flex-1"}
                      value={f.value}
                      maxLength={200}
                      onChange={(e) => set({ value: e.target.value })}
                      placeholder="Valor"
                    />
                  )}
                  <button
                    className={button}
                    onClick={() =>
                      update({ filters: q.filters.filter((_, k) => k !== i) })
                    }
                  >
                    Retirar
                  </button>
                </div>
              </div>
            );
          })}
          {q.filters.length < 5 && (
            <button
              className={button}
              onClick={() => update({ filters: [...q.filters, filter()] })}
            >
              Adicionar filtro {label}
            </button>
          )}
          {join && (
            <div className="space-y-2 border-t border-stone-300 pt-3">
              {Array.from(
                { length: Math.min(q.keys.length + 1, 3) },
                (_, i) => (
                  <label key={i} className="block">
                    Chave {i + 1} de {label}
                    {i ? " (opcional)" : ""}
                    <select
                      className={field}
                      value={q.keys[i] ?? -1}
                      onChange={(e) =>
                        update({
                          keys:
                            +e.target.value === -1
                              ? q.keys.slice(0, i)
                              : [
                                  ...q.keys.slice(0, i),
                                  +e.target.value,
                                  ...q.keys.slice(i + 1),
                                ],
                        })
                      }
                    >
                      <option value={-1}>
                        {i ? "Sem outra chave" : "Escolha uma chave"}
                      </option>
                      {cs.map(
                        ([name, type], j) =>
                          type !== "number" && (
                            <option
                              key={j}
                              value={j}
                              disabled={q.keys.includes(j) && q.keys[i] !== j}
                            >
                              {name}
                            </option>
                          )
                      )}
                    </select>
                  </label>
                )
              )}
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}
const safe = (v: string) => /^(https?:\/\/|\/[^/])/.test(v);
function Table({ data }: { data: Result }) {
  const join = data.sources.length > 1;
  const fields = data.sources.flatMap((s, i) =>
    s.columns.map(
      ([name, , u]) =>
        (join ? (i ? "B · " : "A · ") : "") + name + (u ? " (" + u + ")" : "")
    )
  );
  return (
    <div className="my-4 space-y-3" aria-live="polite">
      <h3 className="font-serif text-xl font-bold">
        {num(data.total)}{" "}
        {join
          ? data.total === 1
            ? "par de registos"
            : "pares de registos"
          : data.total === 1
            ? "registo"
            : "registos"}{" "}
        nas partes consultadas
      </h3>
      {data.sources.map((s, i) => (
        <div key={i} className="break-words border-l-2 border-stone-500 pl-3">
          <strong>
            {i ? "B" : "A"} · {s.project} · {s.title}
          </strong>
          <p>
            Parte {s.part + 1}
            {s.parts ? " de " + s.parts : ""} {s.scope && " · " + s.scope} ·{" "}
            {num(s.read)} {s.read === 1 ? "linha lida" : "linhas lidas"} ·{" "}
            {num(s.found)} após os filtros
            {join &&
              " · " +
                num(s.matched) +
                " com correspondência · " +
                num(s.found - s.unkeyed - s.matched) +
                " sem correspondência · " +
                num(s.unkeyed) +
                " sem chave válida"}
            .
          </p>
          <p className="mt-1 text-xs">
            {s.note}{" "}
            {safe(s.source) && (
              <a
                className="underline"
                target="_blank"
                rel="noreferrer"
                href={s.source}
              >
                Consultar fonte
              </a>
            )}{" "}
            {safe(s.href) && (
              <a
                className="underline"
                target="_blank"
                rel="noreferrer"
                href={s.href}
              >
                Abrir projecto
              </a>
            )}
          </p>
        </div>
      ))}
      {data.sources.some((s) => s.more || s.part > 0) && (
        <p className="border-l-4 border-amber-600 bg-amber-50 p-3 font-semibold">
          Resultado da tabela. Esta vista abrange apenas as partes indicadas.
          Use os botões abaixo para percorrer o arquivo.
        </p>
      )}
      {join && (
        <p>
          {data.literal &&
            "A coincidência de texto não confirma a identidade de pessoas ou entidades. "}
          Os valores mantêm as unidades e os universos originais. Uma linha pode
          surgir em vários pares.
        </p>
      )}
      {data.rows.length > 0 && (
        <div
          tabIndex={0}
          role="region"
          aria-label="Registos encontrados"
          className="max-h-[34rem] overflow-auto border-y"
        >
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-stone-900 text-white">
              <tr>
                {fields.map((f, i) => (
                  <th className="min-w-32 p-2" key={i}>
                    {f}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r, i) => (
                <tr key={i} className="border-b align-top even:bg-stone-50">
                  {r.map((v, j) => (
                    <td key={j} className="p-2">
                      <div className="max-h-52 min-w-24 max-w-sm overflow-auto whitespace-pre-wrap break-words">
                        {v == null || v === "" ? (
                          <span aria-label="Sem valor">—</span>
                        ) : typeof v === "string" &&
                          /^https?:\/\/[^\s]+$/.test(v) ? (
                          <a
                            href={v}
                            target="_blank"
                            rel="noreferrer"
                            className="underline"
                          >
                            {v}
                          </a>
                        ) : (
                          v
                        )}
                      </div>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="break-all text-xs text-stone-600">
        Catálogo de {data.date} · {data.edition} · SHA-256 da consulta{" "}
        {data.digest}
      </p>
    </div>
  );
}
function Global({
  projects,
  select,
}: {
  projects: Project[];
  select: (q: Query) => void;
}) {
  const [project, set] = useState(""),
    [term, search] = useState(""),
    [hits, show] = useState<Hit[]>([]),
    [progress, report] = useState(""),
    [current, save] = useState<Scan | null>(null),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const controller = useRef<AbortController | null>(null);
  const count = useRef(0);
  useEffect(() => () => controller.current?.abort(), []);
  function reset() {
    show([]);
    save(null);
    report("");
    fail("");
    count.current = 0;
  }
  async function run(start?: Scan) {
    if (!start) reset();
    const ac = new AbortController();
    controller.current = ac;
    wait(true);
    fail("");
    let scan: Scan | null = start ?? {
      project,
      index: 0,
      version: "",
      value: term.trim(),
      part: 0,
    };
    try {
      while (scan && !ac.signal.aborted) {
        save(scan);
        const batch: Batch = await ask<Batch>({ scan }, ac.signal);
        if (ac.signal.aborted) break;
        count.current += batch.read;
        show((list) => list.concat(batch.hits));
        report(
          num(batch.done) +
            " de " +
            num(batch.size) +
            " quadros e séries percorridos · " +
            num(count.current) +
            " linhas lidas" +
            (batch.next?.part ? " · Parte " + (batch.next.part + 1) : "")
        );
        scan = batch.next;
        save(scan);
      }
    } catch (e) {
      if (!ac.signal.aborted) fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="space-y-3">
      <p>
        Procure nas células dos quadros e séries do catálogo público. Os
        arquivos são lidos por partes. A pesquisa de todas as bases pode demorar
        e depende das fontes disponíveis. Mantenha esta página aberta.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Onde procurar
          <select
            disabled={busy}
            className={field}
            value={project}
            onChange={(e) => {
              reset();
              set(e.target.value);
            }}
          >
            <option value="">Todas as bases públicas</option>
            {projects.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Texto, data, número ou código
          <input
            disabled={busy}
            className={field}
            value={term}
            maxLength={160}
            onChange={(e) => {
              reset();
              search(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && term.trim()) void run();
            }}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {busy ? (
          <button
            className={button}
            onClick={() => controller.current?.abort()}
          >
            Pausar pesquisa
          </button>
        ) : (
          <>
            {current && (
              <button className={primary} onClick={() => run(current)}>
                Continuar pesquisa
              </button>
            )}
            <button
              className={current ? button : primary}
              disabled={!term.trim()}
              onClick={() => run()}
            >
              {current ? "Recomeçar" : "Pesquisar registos"}
            </button>
          </>
        )}
      </div>
      <p role="status">
        {busy
          ? "A pesquisar… "
          : current
            ? "Pesquisa incompleta. "
            : progress
              ? "Percurso terminado. "
              : ""}
        {progress}
      </p>
      {error && <p role="alert">{error}</p>}
      {progress && (
        <p className="font-semibold">
          {num(hits.reduce((n, h) => n + h.count, 0))} correspondências nas
          linhas lidas, sem eliminar repetições entre quadros.{" "}
          {hits.filter((h) => h.issue).length} partes ou quadros por verificar.
        </p>
      )}
      <div className="max-h-96 divide-y overflow-auto">
        {hits.map((h, i) => (
          <div className="py-2" key={i}>
            <button
              className="text-left font-semibold text-[#9d0010] underline"
              onClick={() => {
                controller.current?.abort();
                select({
                  ...empty(),
                  project: h.project,
                  id: h.id,
                  part: h.part,
                  filters: [{ ...filter(), value: term }],
                });
              }}
            >
              {projects.find((p) => p.slug === h.project)?.title} · {h.title} ·
              Parte {h.part + 1} {h.scope} ·{" "}
              {h.issue ? "Por verificar" : num(h.count)}
            </button>
            <p className="break-words">{h.issue || h.example}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
export function Registos() {
  const [open, toggle] = useState(false),
    [projects, show] = useState<Project[]>([]),
    [a, left] = useState(empty),
    [b, right] = useState(empty),
    [cross, join] = useState(false),
    [busy, wait] = useState(false),
    [data, set] = useState<Result>(),
    [error, fail] = useState(""),
    [preset, choose] = useState(0),
    [mode, change] = useState<"search" | "tables">("tables");
  const controller = useRef<AbortController | null>(null);
  const area = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const reveal = () => {
      if (window.location.hash === "#registos" && area.current) {
        area.current.open = true;
        toggle(true);
      }
    };
    reveal();
    window.addEventListener("hashchange", reveal);
    return () => window.removeEventListener("hashchange", reveal);
  }, []);
  useEffect(() => {
    if (!open) return;
    const ac = new AbortController();
    fetch("/datapolis/perguntas", { signal: ac.signal })
      .then((r) => r.json())
      .then((d: Options) => {
        if (!ac.signal.aborted) show(d.projects);
      })
      .catch(() => {
        if (!ac.signal.aborted)
          fail("Não consegui carregar o catálogo. Volte a abrir a consulta.");
      });
    return () => {
      ac.abort();
      controller.current?.abort();
    };
  }, [open]);
  function reset() {
    controller.current?.abort();
    set(undefined);
    fail("");
    wait(false);
  }
  async function run(l = a, r = b, page = 0, digest?: string, dual = cross) {
    controller.current?.abort();
    const ac = new AbortController();
    controller.current = ac;
    wait(true);
    fail("");
    try {
      const d = await ask<Result>(
        { left: l, right: dual ? r : undefined, page, digest },
        ac.signal
      );
      if (!ac.signal.aborted) {
        set(d);
        left(l);
        if (dual) right(r);
      }
    } catch (e) {
      if (!ac.signal.aborted) {
        set(undefined);
        fail((e as Error).message);
      }
    } finally {
      if (!ac.signal.aborted) wait(false);
    }
  }
  function example(l: Query, r?: Query) {
    reset();
    choose((x) => x + 1);
    left(l);
    right(r ?? empty());
    join(!!r);
    change("tables");
    void run(l, r ?? empty(), 0, undefined, !!r);
  }
  return (
    <details
      id="registos"
      ref={area}
      className="my-4 border-y-2 border-stone-900 py-4 text-sm text-stone-900"
      onToggle={(e) => {
        toggle(e.currentTarget.open);
        if (!e.currentTarget.open) wait(false);
      }}
    >
      <summary className="cursor-pointer font-serif text-xl font-bold">
        Pesquisar e cruzar registos
      </summary>
      {open && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              className={mode === "tables" ? primary : button}
              onClick={() => change("tables")}
            >
              Consultar e cruzar quadros
            </button>
            <button
              className={mode === "search" ? primary : button}
              onClick={() => change("search")}
            >
              Procurar em todas as bases
            </button>
          </div>
          <p className="text-xs text-stone-600">
            Âmbito público · Inclui apenas os estudos publicados do CORPUS. Os
            campos em falta aparecem com um traço. A consulta não certifica a
            actualização das fontes.
          </p>
          <div hidden={mode !== "search"}>
            <Global projects={projects} select={example} />
          </div>
          <div hidden={mode !== "tables"} className="space-y-3">
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                className={button}
                onClick={() =>
                  example({
                    ...empty(),
                    project: contracts.project,
                    id: contracts.id,
                    native: "2061",
                  })
                }
              >
                Exemplo · Contrato BASE 2061
              </button>
              <button
                className={button}
                onClick={() =>
                  example(
                    {
                      ...empty(),
                      project: "beneficios-fiscais-portugal",
                      id: "beneficiarios",
                      year: "2025",
                      keys: [2],
                    },
                    {
                      ...empty(),
                      project: "atlas-dos-apoios-publicos",
                      id: "pares-anuais",
                      year: "2025",
                      keys: [3],
                    }
                  )
                }
              >
                Exemplo · Benefícios e apoios em 2025 por NIPC
              </button>
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={cross}
                onChange={(e) => {
                  reset();
                  join(e.target.checked);
                }}
              />
              Cruzar com uma segunda base
            </label>
            {cross && (
              <p>
                Escolha até três chaves pela mesma ordem. Use identificadores
                empresariais, períodos iguais ou textos coincidentes. Os nomes,
                por si sós, não identificam pessoas. Confirme a compatibilidade
                das categorias e dos universos antes de interpretar os pares.
              </p>
            )}
            <div className="grid gap-4 md:grid-cols-2">
              <Selector
                key={"a" + preset}
                label="A"
                projects={projects}
                q={a}
                change={(v) => {
                  reset();
                  left(v);
                }}
                join={cross}
              />
              {cross && (
                <Selector
                  key={"b" + preset}
                  label="B"
                  projects={projects}
                  q={b}
                  change={(v) => {
                    reset();
                    right(v);
                  }}
                  join={cross}
                />
              )}
            </div>
            <button
              className={primary}
              disabled={
                busy ||
                !a.id ||
                (cross &&
                  (!b.id || !a.keys.length || a.keys.length !== b.keys.length))
              }
              onClick={() => run()}
            >
              {busy
                ? "A consultar…"
                : cross
                  ? "Cruzar registos"
                  : "Consultar registos"}
            </button>
            {data && (
              <>
                {data.sources.some((s) => s.part || s.more) && (
                  <Arquivo
                    data={data}
                    disabled={busy}
                    load={(pos, signal) =>
                      ask<Result>(
                        {
                          left: { ...a, part: pos.a },
                          right: cross ? { ...b, part: pos.b } : undefined,
                        },
                        signal
                      )
                    }
                    open={(hit) =>
                      run(
                        { ...a, part: hit.a },
                        { ...b, part: hit.b },
                        0,
                        hit.digest
                      )
                    }
                  />
                )}
                <Table data={data} />
                <div className="flex flex-wrap items-center gap-2">
                  {data.page > 0 && (
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() => run(a, b, data.page - 1, data.digest)}
                    >
                      Página anterior
                    </button>
                  )}
                  <span>
                    Página {data.page + 1} de{" "}
                    {num(Math.max(1, Math.ceil(data.total / 20)))}
                  </span>
                  {data.next && (
                    <button
                      className={button}
                      disabled={busy}
                      onClick={() => run(a, b, data.page + 1, data.digest)}
                    >
                      Página seguinte
                    </button>
                  )}
                  {data.sources.map((s, i) =>
                    [...(s.part ? [-1] : []), ...(s.more ? [1] : [])].map(
                      (n) => (
                        <button
                          key={i + "-" + n}
                          className={button}
                          disabled={busy}
                          onClick={() =>
                            run(
                              i ? a : { ...a, part: a.part + n },
                              i ? { ...b, part: b.part + n } : b
                            )
                          }
                        >
                          Parte {n < 0 ? "anterior" : "seguinte"} de{" "}
                          {i ? "B" : "A"}
                        </button>
                      )
                    )
                  )}
                </div>
              </>
            )}
          </div>
          {error && (
            <p role="alert" className="text-[#9d0010]">
              {error}
            </p>
          )}
        </div>
      )}
    </details>
  );
}
