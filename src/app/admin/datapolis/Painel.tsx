"use client";
import { useEffect, useState, useCallback } from "react";
import type { State, Receipt } from "./estado";

type Row = State & { slug: string; current: boolean };
type Project = {
  slug: string;
  title: string;
  url: string;
  time: string;
  probe: string;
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
        timeStyle: "short",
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
  projects,
  reasons,
}: {
  projects: Project[];
  reasons: Record<string, string>;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Todos");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [last, setLast] = useState("");
  const reload = useCallback(async () => {
    try {
      const res = await fetch(endpoint, { cache: "no-store" });
      if (!res.ok) throw Error();
      const data = await res.json();
      if (!Array.isArray(data)) throw Error();
      setRows(data);
      setLast(new Date().toISOString());
      setError("");
    } catch {
      setError(
        "Não foi possível ler a Central. Recarregue a página para confirmar o estado dos pedidos."
      );
    }
  }, []);
  useEffect(() => {
    void reload();
    const id = setInterval(() => {
      if (!document.hidden) void reload();
    }, 120000);
    return () => clearInterval(id);
  }, [reload]);
  const items = projects.map((p) => ({
    ...p,
    ...rows.find((r) => r.slug === p.slug),
  }));
  const state = (p: (typeof items)[number]) =>
    p.job ? "Em curso ou na fila" : p.current ? "Confirmados" : "Pendentes";
  const pending = items.filter((p) => state(p) === "Pendentes").length;
  const visible = items.filter(
    (p) =>
      (filter === "Todos" || state(p) === filter) &&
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
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {["Todos", "Confirmados", "Pendentes", "Em curso ou na fila"].map(
          (f) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
              className={
                "rounded border p-3 text-left text-sm " +
                (filter === f
                  ? "border-stone-900 bg-stone-900 text-white"
                  : "border-stone-300 bg-white")
              }
            >
              <span className="block text-3xl font-bold tabular-nums">
                {last
                  ? items.filter((p) => f === "Todos" || state(p) === f).length
                  : "—"}
              </span>
              {f}
            </button>
          )
        )}
      </div>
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
        <button className={actionStyle} onClick={reload}>
          Consultar estado
        </button>
        <button
          className={primary}
          disabled={disabled || !pending}
          onClick={() => act("pending")}
        >
          Actualizar todos os pendentes{last ? " (" + pending + ")" : ""}
        </button>
      </div>
      <div aria-live="polite" className="my-4 text-sm">
        {last && <p>Consulta de {date(last)}</p>}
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
          const status = p.job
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
                      : "Sem prova diária";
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
                    </dt>
                  </div>
                )}
              </dl>
              {latest?.reason && (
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
