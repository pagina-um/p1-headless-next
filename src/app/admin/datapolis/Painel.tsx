"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { diagnosis, summary, matches } from "./diagnostico";
import type { State, Receipt } from "./estado";

type Row = State & { slug: string; current: boolean };
type Project = {
  slug: string;
  title: string;
  url: string;
  time: string;
  probe: string;
  section: string;
  panel: boolean;
};
const actionStyle =
  "rounded border border-stone-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-stone-100 disabled:opacity-50";
const primary =
  "rounded bg-red-800 px-3 py-2 text-sm font-semibold text-white hover:bg-red-900 disabled:opacity-50";
const date = (s?: string) =>
  s
    ? new Date(s).toLocaleString("pt-PT", {
        timeZone: "Europe/Lisbon",
        dateStyle: "short",
        timeStyle: "medium",
      })
    : "Sem registo";
const label = {
  published: "Publicado",
  unchanged: "Sem novidades",
  restored: "Reposto",
  failed: "Falhou",
  partial: "Incompleto",
};
const verified = (r: Receipt) =>
  ["published", "unchanged", "restored"].includes(r.outcome);
const endpoint = "/admin/datapolis/operacoes";

export default function Panel({
  initialQuery = "",
  projects,
  reasons,
}: {
  initialQuery?: string;
  projects: Project[];
  reasons: Record<string, string>;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [group, setGroup] = useState("");
  const [query, setQuery] = useState(initialQuery);
  const [section, setSection] = useState("");
  const [cycle, setCycle] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [last, setLast] = useState("");
  const [web, setWeb] = useState<
    Record<string, { at: string; match: boolean; error?: string }>
  >({});
  const browserCheck = useCallback(async () => {
    const targets = projects.filter((p) =>
      ["casos-de-politica", "natal-em-contas"].includes(p.slug)
    );
    if (!targets.length || document.hidden) return;
    const read = async (url: string, publicData = false) => {
      const r = await fetch(url, {
        cache: "no-store",
        credentials: publicData ? "omit" : "same-origin",
        redirect: "error",
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw Error("HTTP " + r.status);
      return r.json();
    };
    const expected = await read("/admin/datapolis/conferencia").catch(
      () => null
    );
    await Promise.all(
      targets.map(async (p) => {
        let match = false,
          error = "";
        try {
          const url = new URL(p.probe);
          if (!expected || url.origin !== location.origin) throw Error();
          match = matches(
            expected[p.slug],
            await read(url.pathname, true),
            p.slug
          );
        } catch (e) {
          error =
            e instanceof Error && /^HTTP [0-9]{3}$/.test(e.message)
              ? e.message
              : "Leitura indisponível";
        }
        setWeb((prev) => ({
          ...prev,
          [p.slug]: { match, error, at: new Date().toISOString() },
        }));
      })
    );
  }, [projects]);
  useEffect(() => {
    void browserCheck();
    const timer = setInterval(() => void browserCheck(), 300000);
    return () => clearInterval(timer);
  }, [browserCheck]);
  const seq = useRef(0);
  const [clock, setClock] = useState(0);
  const reload = useCallback(async () => {
    const request = ++seq.current;
    try {
      const res = await fetch(endpoint, {
        cache: "no-store",
        signal: AbortSignal.timeout(18000),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!Array.isArray(data)) throw Error();
      if (request !== seq.current) return;
      setClock(Date.now());
      setRows(data);
      setLast(new Date().toISOString());
      setError("");
    } catch {
      if (request !== seq.current) return;
      setError(
        "Não foi possível ler a Central. Recarregue a página para confirmar o estado dos pedidos."
      );
    }
  }, []);
  useEffect(() => {
    void reload();
    const refresh = () => {
      if (!document.hidden) void reload();
    };
    const id = setInterval(refresh, 30000);
    const tick = setInterval(() => {
      if (!document.hidden) setClock(Date.now());
    }, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(id);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [reload]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 8000);
    return () => clearTimeout(t);
  }, [notice]);
  const age = (at: string) => {
    const t = Math.max(0, Math.floor((clock - Date.parse(at)) / 1000));
    return (
      (t >= 3600 ? Math.floor(t / 3600) + " h " : "") +
      (Math.floor(t / 60) % 60) +
      " min " +
      String(t % 60).padStart(2, "0") +
      " s"
    );
  };
  const items = projects.map((p) => ({
    ...p,
    browser: web[p.slug],
    ...rows.find((r) => r.slug === p.slug),
  }));
  const problem = (p: (typeof items)[number]) =>
    diagnosis(p.slug, { history: p.history || [], job: p.job, check: p.check });
  const groups = Array.from(
    new Set(items.map((p) => problem(p)?.group).filter((x): x is string => !!x))
  );
  const state = (p: (typeof items)[number]) =>
    p.job
      ? p.job.started
        ? "Em execução"
        : "Na fila"
      : p.current
        ? "Confirmados"
        : problem(p)
          ? "Com falhas"
          : "Pendentes";
  const totals = summary(items, last || "1970-01-01T00:00:00Z");
  const inFilter = (p: (typeof items)[number], name: string) =>
    name === "Todos" ||
    (name === "Confirmados" ? !!p.current : state(p) === name);
  const events = items
    .flatMap((p) => {
      const log: { at: string; title: string; text: string }[] = [];
      for (const entry of [
        ...(p.job ? [p.job] : []),
        ...(p.history || []).slice(0, 5),
      ]) {
        log.push({
          at: entry.requested,
          title: p.title,
          text: "Pedido registado",
        });
        if (entry.started)
          log.push({
            at: entry.started,
            title: p.title,
            text: "Início registado",
          });
        if ("outcome" in entry) {
          const r = entry as Receipt;
          log.push({
            at: r.at,
            title: p.title,
            text:
              label[r.outcome] + (r.reason ? " · " + reasons[r.reason] : ""),
          });
        }
      }
      return log;
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const recent = events.slice(0, 5);
  const pending = items.filter((p) =>
    ["Pendentes", "Com falhas"].includes(state(p))
  ).length;
  const visible = items.filter(
    (p) =>
      inFilter(p, filter) &&
      (!section || section === p.section) &&
      (!cycle || cycle === p.time) &&
      (!group || problem(p)?.group === group) &&
      p.title
        .toLocaleLowerCase("pt")
        .includes(query.trim().toLocaleLowerCase("pt"))
  );
  async function act(action: string, slug?: string, target?: string) {
    if (busy) return;
    if (
      action === "pending" &&
      !window.confirm(
        "Pedir a actualização de " + pending + " projectos pendentes?"
      )
    )
      return;
    if (
      action === "restore" &&
      !window.confirm(
        "Pedir a reposição desta edição? A rotina tem de validar a cópia e preservar a edição actual antes de publicar."
      )
    )
      return;
    setBusy(slug || "all");
    setNotice("");
    try {
      if (action === "check") void browserCheck();
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Datapolis": "admin" },
        body: JSON.stringify({ action, slug, target }),
      });
      if (!res.ok) throw Error();
      const data = await res.json();
      setNotice(
        action === "check"
          ? data.check.error ||
              "Ficheiro público lido. Consulte a comparação no projecto."
          : action === "cancel"
            ? "Pedido cancelado."
            : data.count === 1
              ? "Um pedido na fila. A publicação aguarda validação."
              : data.count + " pedidos na fila."
      );
    } catch {
      setNotice("Pedido por confirmar. Consulte o estado antes de repetir.");
    } finally {
      await reload();
      setBusy("");
    }
  }
  const disabled = !!busy || !!error || !rows.length;
  return (
    <section className="mt-6">
      {last && (
        <div className="mb-4 rounded-lg border border-stone-300 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <strong>
              {error
                ? "Ligação interrompida · dados anteriores"
                : "Estado da fila e das publicações"}
            </strong>
            <span>Leitura do painel a cada 30 s</span>
          </div>
          <p className="mt-3 text-lg font-bold" aria-live="polite">
            {totals.current} de {items.length} com prova válida hoje ·{" "}
            {Math.round((100 * totals.current) / items.length)}%
          </p>
          <div className="my-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded bg-stone-100 p-3">
              <strong className="block text-xl">
                {totals.automatic} de {items.length}
              </strong>
              Com prova de rotina agendada hoje
            </div>
            <div className="rounded bg-stone-100 p-3">
              <strong className="block text-xl">{totals.published}</strong>Com
              publicação confirmada hoje
            </div>
          </div>
          <p className="text-xs text-stone-600">
            Um projecto pode estar confirmado e ter outro pedido na fila. A
            prova válida exige que o último resultado coincida com a edição
            pública. As duas caixas contam projectos com comprovativos de hoje,
            mesmo que uma tentativa posterior tenha falhado. Os pedidos manuais
            ficam fora da prova agendada.
          </p>
          <progress
            aria-label="Projectos com prova válida"
            className="block my-2 w-full h-3 accent-green-700"
            value={totals.current}
            max={items.length}
          />
          <p className="text-sm">
            {totals.running
              ? totals.running + " com início registado e sem resultado final."
              : "Nenhuma execução com início registado por concluir."}{" "}
            {totals.waiting > 0 && totals.waiting + " a aguardar início."}
          </p>
          {totals.oldest && (
            <p className="text-sm">
              Pedido mais antigo por iniciar · {date(totals.oldest)} · há{" "}
              {age(totals.oldest)}
            </p>
          )}
          {totals.waiting > 0 && !totals.running && (
            <p className="mt-2 text-sm font-bold text-amber-900">
              Fila sem execução activa registada. A consulta do painel não
              inicia a recolha.
            </p>
          )}
          <p className="mt-2 text-xs text-stone-600">
            Última leitura · {date(last)} · há {age(last)}
          </p>
          {recent.length > 0 && (
            <div className="mt-4 border-t pt-3">
              <h2 className="font-bold">Últimos movimentos</h2>
              <ol>
                {recent.map((e, i) => (
                  <li className="py-1 text-sm" key={i}>
                    <time className="tabular-nums text-stone-600">
                      {date(e.at)}
                    </time>{" "}
                    · {e.title} · <strong>{e.text}</strong>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-xs text-stone-600">
                Último movimento há {age(recent[0].at)}. O tempo decorrido não
                mede trabalho realizado.
              </p>
            </div>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {[
          "Todos",
          "Na fila",
          "Em execução",
          "Confirmados",
          "Com falhas",
          "Pendentes",
        ].map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => {
              setGroup("");
              setFilter(f);
            }}
            className={
              "rounded border p-3 text-left text-sm " +
              (filter === f
                ? "border-stone-900 bg-stone-900 text-white"
                : "border-stone-300 bg-white")
            }
          >
            <span className="block text-3xl font-bold tabular-nums">
              {last ? items.filter((p) => inFilter(p, f)).length : "—"}
            </span>
            {f}
          </button>
        ))}
      </div>
      {last && (groups.length > 0 || group) && (
        <div className="my-4 rounded-lg border border-amber-300 bg-amber-50 p-3">
          <h2 className="mb-2 font-semibold">Motivos por resolver</h2>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <button
                type="button"
                className={group === g ? primary : actionStyle}
                key={g}
                aria-pressed={group === g}
                onClick={() => {
                  setFilter("Todos");
                  setGroup(group === g ? "" : g);
                  setQuery("");
                }}
              >
                {g} · {items.filter((p) => problem(p)?.group === g).length}
              </button>
            ))}
            {group && (
              <button
                type="button"
                className={actionStyle}
                onClick={() => setGroup("")}
              >
                Limpar filtro
              </button>
            )}
          </div>
        </div>
      )}
      <p className="my-3 text-sm text-stone-600">
        A confirmação exige uma conferência da fonte hoje e uma leitura
        coincidente da edição pública. A verificação manual lê uma amostra e
        compara-a com a última prova registada.
      </p>
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          aria-label="Pesquisar projecto"
          className="min-w-0 flex-auto rounded border border-stone-300 px-3 py-2"
          placeholder="Pesquisar projecto"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Secção"
          className={actionStyle}
          value={section}
          onChange={(e) => setSection(e.target.value)}
        >
          <option value="">Todas as secções</option>
          {Array.from(new Set(projects.map((p) => p.section)))
            .sort((a, b) => a.localeCompare(b, "pt"))
            .map((value) => (
              <option key={value}>{value}</option>
            ))}
        </select>
        <select
          aria-label="Horário"
          className={actionStyle}
          value={cycle}
          onChange={(e) => setCycle(e.target.value)}
        >
          <option value="">Todos os horários</option>
          {Array.from(new Set(projects.map((p) => p.time)))
            .sort()
            .map((value) => (
              <option key={value}>{value}</option>
            ))}
        </select>
        <button className={actionStyle} onClick={reload}>
          Consultar estado
        </button>
        <button
          className={primary}
          disabled={disabled || !pending}
          onClick={() => act("pending")}
        >
          Actualizar todos os pendentes e falhas
          {last ? " (" + pending + ")" : ""}
        </button>
      </div>
      <div aria-live="polite" className="my-4 text-sm">
        {error && <p className="text-red-800">{error}</p>}
        <p className="font-bold">{busy ? "A processar o pedido…" : notice}</p>
      </div>
      {!last && !error && <p>A consultar os registos…</p>}
      {last && !visible.length && <p>Nenhum projecto corresponde ao filtro.</p>}
      {last &&
        visible.map((p) => {
          const h = p.history || [],
            latest = h[0],
            served = h.find(verified),
            published = h.find(
              (r) => r.outcome === "published" || r.outcome === "restored"
            );
          const issue = problem(p);
          const status =
            issue?.group ||
            (p.job
              ? p.job.started
                ? "Em execução"
                : "Na fila"
              : p.current
                ? label[latest.outcome]
                : latest && !verified(latest)
                  ? label[latest.outcome]
                  : p.check?.error
                    ? "Leitura falhou"
                    : served && p.check?.hash !== served.proof
                      ? "Edição divergente"
                      : served
                        ? "A reconfirmar"
                        : "Sem prova diária");
          return (
            <article key={p.slug} className="border-t border-stone-300 py-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="font-serif text-xl font-bold">
                  <a
                    className="hover:underline"
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {p.title} ↗
                  </a>
                </h2>
                <span
                  className={
                    "rounded px-2 py-1 text-xs font-bold " +
                    (p.job
                      ? "bg-blue-100 text-blue-900"
                      : p.current
                        ? "bg-green-100 text-green-900"
                        : "bg-amber-100 text-amber-950")
                  }
                >
                  {status}
                  {p.job && p.current ? " · Com prova válida hoje" : ""}
                </span>
              </div>
              <dl className="my-3 grid grid-cols-2 gap-3 text-sm md:grid-cols-5">
                {[
                  ["Horário diário", p.time],
                  [
                    "Última execução",
                    date(p.job?.started || h.find((r) => r.started)?.started),
                  ],
                  ["Última publicação", date(published?.at)],
                  ["Dados até", served?.sourceDate || "—"],
                  [
                    "Registos · novos",
                    served
                      ? served.records?.toLocaleString("pt-PT") +
                        " · +" +
                        served.added
                      : "—",
                  ],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-stone-500">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
                {p.job && (
                  <div className="col-span-2">
                    <dt>
                      {p.job.action === "restore"
                        ? "Reposição"
                        : "Actualização"}{" "}
                      pedida em {date(p.job.requested)}
                      <strong className="block mt-1 tabular-nums">
                        {p.job.started ? "Desde o início · " : "Em espera · "}
                        {age(p.job.started || p.job.requested)}
                      </strong>
                    </dt>
                  </div>
                )}
              </dl>
              {issue && (
                <p className="mb-3 rounded border-l-4 border-amber-600 bg-amber-50 p-3 text-sm">
                  {issue.detail}
                </p>
              )}
              {latest && (
                <p className="mb-2 text-sm">
                  <strong>Último resultado</strong> · {label[latest.outcome]} ·{" "}
                  {date(latest.at)} ·{" "}
                  {latest.run?.startsWith("manual-")
                    ? "Intervenção manual"
                    : latest.action === "scheduled"
                      ? "Rotina agendada"
                      : "Pedido do admin"}
                </p>
              )}
              {p.browser && (
                <p className="mb-2 text-sm">
                  Leitura no navegador · {date(p.browser.at)} ·{" "}
                  {p.browser.error ||
                    (p.browser.match
                      ? "Edição do jornal coincidente"
                      : "Não coincide com a edição do jornal")}
                  . A validação da fonte é independente.
                </p>
              )}
              {latest?.reason && !issue && (
                <p className="mb-2 text-sm font-semibold text-red-800">
                  {reasons[latest.reason]}
                </p>
              )}
              {p.check && (
                <p className="mb-3 text-sm">
                  <a
                    className="underline"
                    href={p.probe}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Ficheiro público
                  </a>{" "}
                  · {date(p.check.at)} ·{" "}
                  {p.check.error ||
                    (served
                      ? p.check.hash === served.proof
                        ? "Amostra coincidente"
                        : "Amostra diferente"
                      : "Lido, sem referência anterior")}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {p.panel && (
                  <a
                    className="rounded border border-teal-800 px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50"
                    href={
                      "/admin/datapolis/controlo/abrir?projecto=" +
                      encodeURIComponent(p.slug)
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ficha e histórico ↗
                  </a>
                )}
                <button
                  disabled={disabled || !!p.job}
                  onClick={() => act("update", p.slug)}
                  className={primary}
                >
                  Actualizar e publicar
                </button>
                <button
                  disabled={disabled}
                  onClick={() => act("check", p.slug)}
                  className={actionStyle}
                >
                  Verificar publicação
                </button>
                {p.job && !p.job.started && (
                  <button
                    disabled={disabled}
                    className={actionStyle}
                    onClick={() => act("cancel", p.slug, p.job?.id)}
                  >
                    Cancelar pedido
                  </button>
                )}
              </div>
              <details className="mt-3 text-sm">
                <summary className="cursor-pointer font-semibold">
                  Histórico e reposição ({h.length})
                </summary>
                {!h.length && (
                  <p className="my-2">
                    Ainda não foi registada uma execução nesta Central.
                  </p>
                )}
                {h.map((r, i) => (
                  <div
                    className="my-2 break-all rounded bg-stone-100 p-3"
                    key={r.id}
                  >
                    <strong>
                      {label[r.outcome]} · {date(r.at)}
                    </strong>{" "}
                    ·{" "}
                    {r.action === "scheduled"
                      ? "Agendada"
                      : r.action === "restore"
                        ? "Reposição"
                        : "Pedido do admin"}
                    <p>
                      Pedido {r.id} · Início {date(r.started)}
                    </p>
                    {r.run && <p>Execução {r.run}</p>}
                    {r.reason && <p>{reasons[r.reason]}</p>}
                    {r.digest && (
                      <>
                        <p>
                          Edição {r.edition} · {r.records} registos · +{r.added}{" "}
                          · Dados até {r.sourceDate}
                        </p>
                        <p>SHA-256 da edição {r.digest}</p>
                        <p>SHA-256 da amostra {r.proof}</p>
                      </>
                    )}
                    {verified(r) &&
                      r.digest !== served?.digest &&
                      h.findIndex((x) => x.digest === r.digest) === i && (
                        <button
                          className={actionStyle + " mt-2"}
                          disabled={disabled || !!p.job}
                          onClick={() => act("restore", p.slug, r.id)}
                        >
                          Repor esta edição
                        </button>
                      )}
                  </div>
                ))}
              </details>
            </article>
          );
        })}
    </section>
  );
}
