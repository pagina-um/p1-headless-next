"use client";
import { useEffect, useState, useCallback } from "react";
import {
  stages,
  criteria,
  type Radar,
  type Settings,
  type Stage,
} from "./modelo";
type View = Radar & { week: string[]; recent: string[]; available: string[] };
const button =
  "rounded border border-stone-300 bg-white px-3 py-2 text-sm font-semibold hover:bg-stone-100 disabled:opacity-50";
const primary =
  "rounded bg-red-800 px-4 py-2 font-semibold text-white hover:bg-red-900 disabled:opacity-50";
const date = (s: string) =>
  new Date(s).toLocaleString("pt-PT", {
    timeZone: "Europe/Lisbon",
    dateStyle: "short",
    timeStyle: "short",
  });
const endpoint = "/admin/datapolis/radar/dados";
const switches = [
  ["enabled", "Activar o Radar"],
  ["email", "Enviar por correio electrónico"],
  ["urgent", "Antecipar o envio das minutas pedidas com 90 ou mais pontos"],
  ["daily", "Envio diário das minutas pedidas"],
  ["cross", "Cruzar bases seleccionadas"],
  ["revisions", "Detectar correcções e supressões"],
  ["pitch", "Sugerir diligências e contraditório"],
  ["draft", "Preparar minutas no estilo do PAV"],
  ["learn", "Ajustar a pontuação às minhas escolhas"],
] as const;
export default function Panel({ names }: { names: Record<string, string> }) {
  const [data, setData] = useState<View>();
  const [edit, setEdit] = useState<Settings>();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [days, setDays] = useState<7 | 14>(14);
  const [lengths, setLengths] = useState<
    Record<string, { min: number; max: number }>
  >({});
  const [scope, setScope] = useState("recent");
  const [filter, setFilter] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("Pistas");
  const [minimum, setMinimum] = useState(75);
  const load = useCallback(
    async (payload?: Record<string, unknown>) => {
      setBusy(true);
      setMsg("");
      try {
        const res = await fetch(
          endpoint,
          payload
            ? {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Datapolis": "admin",
                },
                body: JSON.stringify({ ...payload, version: data?.version }),
              }
            : { cache: "no-store" }
        );
        if (!res.ok) {
          setMsg(
            res.status === 409
              ? "O registo mudou. Recarregue antes de editar."
              : "Não foi possível concluir a operação. Volte a tentar."
          );
          return;
        }
        const r = (await res.json()) as View;
        setData(r);
        setEdit(r.settings);
        if (payload?.action === "scan") {
          setScope("recent");
          setSearch("");
          setFilter("");
          setMsg(
            "Pesquisa concluída. As pistas estão ordenadas por relevância."
          );
        } else if (payload) setMsg("Alterações guardadas.");
        else if (data?.version === undefined && r.scan) setDays(r.scan.days);
      } catch {
        setMsg("Falha na ligação. Volte a consultar o Radar.");
      } finally {
        setBusy(false);
      }
    },
    [data?.version]
  );
  useEffect(() => {
    if (!data) void load();
  }, [data, load]);
  if (!data || !edit)
    return (
      <div role="status">
        {msg || "A consultar o Radar…"}
        {msg && (
          <button className={button} onClick={() => load()}>
            Repetir
          </button>
        )}
      </div>
    );
  const dirty = JSON.stringify(edit) !== JSON.stringify(data.settings);
  const selected = Object.values(data.settings.rules).filter(
    (x) => x.alert
  ).length;
  const visible = data.items.filter(
    (x) =>
      (scope === "all" ||
        (data.recent.includes(x.id) &&
          ((scope === "recent" &&
            (days === 14 || data.week.includes(x.id)) &&
            !["Arquivar", "Descartar", "Publicado"].includes(x.stage) &&
            data.settings.rules[x.slug]?.alert) ||
            (scope === "pending" && x.requested && !x.sent)))) &&
      (!filter || filter === x.stage) &&
      [x.headline, x.context, x.facts, names[x.slug]]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase().trim())
  );
  const priority = (verdict?: string) =>
    verdict === "Investigar"
      ? 3
      : verdict === "Confirmar"
        ? 2
        : verdict === "Sem matéria"
          ? 0
          : 1;
  if (scope === "recent")
    visible.sort(
      (a, b) =>
        priority(b.assessment?.verdict) - priority(a.assessment?.verdict) ||
        b.score - a.score ||
        b.observed.localeCompare(a.observed)
    );
  const shortlist = visible
    .filter((x) => x.assessment?.verdict !== "Sem matéria")
    .filter((x, i, arr) => arr.findIndex((y) => y.slug === x.slug) === i)
    .slice(0, 6);
  const change = (x: Partial<Settings>) => setEdit({ ...edit, ...x });
  function navigate(to: string) {
    if (dirty && !window.confirm("Sair sem guardar as alterações?")) return;
    setEdit(data!.settings);
    setTab(to);
    setMsg("");
  }
  const mass = (x: Partial<Settings["rules"][string]>) =>
    change({
      rules: Object.fromEntries(
        Object.entries(edit.rules).map(([k, v]) => [k, { ...v, ...x }])
      ),
    });
  return (
    <>
      <div className="my-4 flex flex-wrap items-center gap-3 bg-stone-900 px-4 py-3 text-sm text-white">
        <span className="font-bold">
          {data.settings.enabled ? "Radar activo" : "Radar suspenso"}
        </span>
        <span>
          {selected} de {Object.keys(names).length} bases
        </span>
        <span>
          {data.settings.email && data.settings.enabled
            ? "Envio activo"
            : "Envio desligado"}
        </span>
        <span>
          {
            data.items.filter(
              (x) => data.recent.includes(x.id) && x.stage === "Nova"
            ).length
          }{" "}
          novas pistas
        </span>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        {["Pistas", "Bases", "Preferências"].map((t) => (
          <button
            key={t}
            className={t === tab ? primary : button}
            aria-pressed={t === tab}
            disabled={busy}
            onClick={() => navigate(t)}
          >
            {t}
          </button>
        ))}
        <button
          className={button + " ml-auto"}
          disabled={busy}
          onClick={() => {
            if (!dirty || window.confirm("Recarregar sem guardar?"))
              void load();
          }}
        >
          Recarregar
        </button>
      </div>
      <p role="status" className="mb-3 text-sm font-bold">
        {busy ? "A processar…" : msg}
      </p>
      {data.dispatch && (
        <p className="mb-3 bg-amber-50 p-3 text-sm">
          Envio iniciado em {date(data.dispatch.at)}. A confirmação de envio
          está pendente. Referência {data.dispatch.id}.
        </p>
      )}
      {tab === "Pistas" && (
        <>
          <section className="mb-5 rounded border border-stone-300 bg-white p-4">
            <h2 className="font-serif text-2xl font-bold">
              Pesquisa de investigação
            </h2>
            <p className="my-2 text-sm">
              Escolha o prazo para factos novos ou alterações de séries
              históricas. Os valores podem referir-se a anos anteriores.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {([7, 14] as const).map((n) => (
                <label key={n} className="flex items-center gap-2">
                  <input
                    className="h-5 w-5 accent-red-800"
                    type="radio"
                    name="days"
                    checked={days === n}
                    disabled={busy}
                    onChange={() => {
                      setDays(n);
                      setScope("recent");
                    }}
                  />
                  Menos de {n} dias
                </label>
              ))}
              <button
                type="button"
                className={primary}
                disabled={busy || !data.settings.enabled || selected === 0}
                onClick={() => load({ action: "scan", days })}
              >
                Pesquisar agora
              </button>
            </div>
            <p className="mt-3 text-sm">
              A pesquisa compara os valores das séries e procura factos datados
              nas bases activas. Uma simples consulta sem alterações não renova
              o prazo.
            </p>
            {data.scan && (
              <div className="mt-3 border-t pt-2 text-sm">
                Última pesquisa · {date(data.scan.at)} · menos de{" "}
                {data.scan.days} dias · {data.scan.added} novas pistas ·{" "}
                {data.scan.checked - data.scan.gaps.length} de{" "}
                {data.scan.checked} bases com leitura dos indicadores indicados
                abaixo.
                {data.scan.gaps.length > 0 && (
                  <details>
                    <summary className="cursor-pointer">
                      Bases com leitura incompleta
                    </summary>
                    {data.scan.gaps.map((k) => names[k]).join(" · ")}
                  </details>
                )}
                {data.scan.details && (
                  <details className="my-3">
                    <summary className="cursor-pointer font-bold">
                      O que foi pesquisado em cada base
                    </summary>
                    {Object.keys(names)
                      .filter(
                        (k) =>
                          data.scan?.details?.[k] || data.scan?.gaps.includes(k)
                      )
                      .map((k) => {
                        const info = data.scan?.details?.[k];
                        return (
                          <div key={k} className="border-t py-2">
                            <strong>{names[k]}</strong>
                            {data.scan?.report?.[k] && (
                              <p className="my-1 border-l-2 border-red-800 pl-2">
                                {data.scan.report[k]}
                              </p>
                            )}
                            {data.scan?.gaps.includes(k) && (
                              <span className="text-red-800">
                                {" "}
                                · leitura incompleta
                              </span>
                            )}
                            {info && (
                              <p>
                                {info.scope}.{" "}
                                {info.series > 0 && (
                                  <>
                                    {info.series} séries consultadas ·{" "}
                                    {info.dated} com data recente ou alteração
                                    comprovada.{" "}
                                  </>
                                )}
                                {info.signals} pistas detectadas · {info.added}{" "}
                                novas.
                              </p>
                            )}
                          </div>
                        );
                      })}
                  </details>
                )}
                <p>
                  {data.scan.reviewed
                    ? "Revisão editorial concluída em " +
                      date(data.scan.reviewed)
                    : "Análise automática disponível. A revisão das fontes fica a cargo da próxima execução da Central."}
                </p>
              </div>
            )}
          </section>
          {scope === "recent" && shortlist.length > 0 && (
            <section className="mb-6 border-y-2 border-stone-900 py-4">
              <h2 className="font-serif text-2xl font-bold">
                O que merece investigação?
              </h2>
              <p className="mb-3 text-sm">
                Até seis temas de bases distintas, por prioridade. A pontuação
                automática serve para ordenar as pistas.
              </p>
              {shortlist.map((x) => (
                <div key={x.id} className="break-words border-t py-3">
                  <p className="text-sm font-bold text-red-800">
                    {names[x.slug]} · {x.assessment?.verdict ?? "Por verificar"}
                  </p>
                  <a
                    className="font-serif text-xl font-bold underline"
                    href={"#pista-" + x.id}
                  >
                    {x.headline}
                  </a>
                  <p className="mt-1 text-sm">
                    {x.assessment?.reason ??
                      x.facts.slice(0, 270) + (x.facts.length > 270 ? "…" : "")}
                  </p>
                  <p className="mt-1 text-sm italic">
                    {x.assessment?.check ?? x.context}
                  </p>
                </div>
              ))}
            </section>
          )}
          <p className="mb-3 text-sm">
            Escolha os alertas e a extensão de cada texto no estilo de Pedro
            Almeida Vieira. Para pedir um número exacto de caracteres, indique o
            mesmo valor nos dois campos. Só as minutas verificadas seguem para
            pavieira@paginaum.pt.
          </p>
          <div className="flex flex-wrap gap-2">
            <select
              className="rounded border bg-white p-2"
              aria-label="Mostrar pistas"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="recent">Pistas · menos de {days} dias</option>
              <option value="pending">Pedidos pendentes</option>
              <option value="all">Todo o arquivo</option>
            </select>
            <input
              type="search"
              className="min-w-0 flex-auto rounded border p-2"
              aria-label="Pesquisar pistas"
              placeholder="Pesquisar título, assunto ou base"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              aria-label="Filtrar por estado"
              className="rounded border bg-white p-2"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">Todos os estados</option>
              {stages.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </div>
          {!visible.length && (
            <div className="my-6 border-y border-stone-300 py-8">
              <h2 className="font-serif text-2xl font-bold">
                {data.items.length
                  ? "Sem resultados para estes filtros"
                  : "Ainda não há pistas registadas"}
              </h2>
              <p className="my-2 max-w-2xl">
                O Radar compara os dados confirmados com as séries históricas.
                Uma actualização sem novidades não gera uma notícia. Escolha as
                bases e o limiar de interesse.
              </p>
              <button className={button} onClick={() => navigate("Bases")}>
                Escolher bases
              </button>
            </div>
          )}
          {visible.map((x) => {
            const range = lengths[x.id] ?? {
              min: x.brief?.min ?? 4000,
              max: x.brief?.max ?? 6000,
            };
            const valid =
              Number.isInteger(range.min) &&
              Number.isInteger(range.max) &&
              range.min > 0 &&
              range.max <= 30000 &&
              range.min <= range.max;
            return (
              <article
                id={"pista-" + x.id}
                key={x.id}
                className="my-5 break-words rounded border border-stone-300 bg-white p-4 sm:p-6"
              >
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <strong className="bg-red-800 px-2 py-1 text-white">
                    {x.score}/100
                  </strong>
                  <span>{x.kind}</span>
                  <span>{date(x.at)}</span>
                  <span>
                    {x.sent
                      ? "Enviado em " + date(x.sent)
                      : !data.recent.includes(x.id)
                        ? "Fora do prazo"
                        : data.dispatch?.ids.includes(x.id)
                          ? "Em envio"
                          : x.requested
                            ? !data.available.includes(x.id)
                              ? "Pedido suspenso"
                              : x.article
                                ? "Minuta pronta"
                                : "A aguardar redacção"
                            : "Sem pedido"}
                  </span>
                </div>
                {x.observed && (
                  <p className="mt-2 text-sm">
                    {x.basis === "edition"
                      ? "Edição actualizada"
                      : x.basis === "comparison"
                        ? "Alteração entre leituras desde"
                        : "Último dado"}{" "}
                    · {x.observed.split("-").reverse().join("/")}
                  </p>
                )}
                <p className="my-3 text-sm font-bold">
                  {[x.slug, ...x.related].map((k) => names[k]).join(" × ")} ·{" "}
                  {x.period}
                </p>
                <h2 className="font-serif text-2xl font-bold">{x.headline}</h2>
                {[
                  [x.assessment?.verdict ?? "Avaliação", x.assessment?.reason],
                  ["Verificação editorial", x.assessment?.check],
                  ["O que mudou", x.facts],
                  ["Interesse jornalístico", x.context],
                  ["Cruzamento de fontes", x.corroboration],
                  ["Limites da prova", x.limits],
                  ["Diligências e contraditório", x.next],
                ].map(
                  ([h, v]) =>
                    v && (
                      <div key={h}>
                        <h3 className="mt-4 font-bold">{h}</h3>
                        <p className="whitespace-pre-line">{v}</p>
                      </div>
                    )
                )}
                <div className="my-4 flex flex-wrap gap-3">
                  {Array.from(
                    new Set([...x.links, ...(x.assessment?.links ?? [])])
                  ).map((link, i) => (
                    <a
                      key={i}
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      className="break-all text-sm text-red-800 underline"
                    >
                      {i + 1}. {new URL(link).hostname}
                    </a>
                  ))}
                </div>
                {x.article && (
                  <details className="my-3 border-y py-3">
                    <summary className="cursor-pointer font-bold">
                      Ler minuta · revisão editorial obrigatória
                    </summary>
                    {[
                      ["Lead curto", x.short],
                      ["Lead longo", x.lead],
                      ["Artigo", x.article],
                      ["Proposta gráfica", x.graphics],
                    ].map(([h, v]) => (
                      <div key={h}>
                        <h3 className="mt-4 font-semibold">{h}</h3>
                        <p className="whitespace-pre-wrap font-serif text-lg leading-relaxed">
                          {v}
                        </p>
                      </div>
                    ))}
                  </details>
                )}
                <details className="mb-4 text-sm">
                  <summary className="cursor-pointer">
                    Pontuação e edição
                  </summary>
                  {criteria.map((c, i) => (
                    <p key={c}>
                      {c} · {x.scores[i]}/20
                    </p>
                  ))}
                  <p>Ajuste editorial · {x.adjustment}</p>
                  <p className="break-all">Edição {x.edition}</p>
                </details>
                {!x.sent &&
                  data.recent.includes(x.id) &&
                  !data.dispatch?.ids.includes(x.id) && (
                    <div className="mb-4">
                      {x.requested || data.available.includes(x.id) ? (
                        <>
                          {x.requested ? (
                            <p className="mb-2 text-sm">
                              Pedido · {x.brief?.min ?? 4000} a{" "}
                              {x.brief?.max ?? 6000} caracteres · menos de{" "}
                              {x.brief?.days ?? 14} dias
                            </p>
                          ) : (
                            <fieldset className="mb-3">
                              <legend className="mb-2 font-semibold">
                                Caracteres com espaços · corpo do texto
                              </legend>
                              <div className="flex flex-wrap gap-3">
                                {(["min", "max"] as const).map((k) => (
                                  <label key={k} className="text-sm">
                                    {k === "min" ? "Mínimo" : "Máximo"}
                                    <input
                                      type="number"
                                      min={1}
                                      max={30000}
                                      inputMode="numeric"
                                      className="mt-1 block w-28 rounded border p-2 text-base"
                                      value={range[k] || ""}
                                      onChange={(e) =>
                                        setLengths({
                                          ...lengths,
                                          [x.id]: {
                                            ...range,
                                            [k]: Number(e.target.value),
                                          },
                                        })
                                      }
                                    />
                                  </label>
                                ))}
                              </div>
                              {!valid && (
                                <p role="alert">
                                  Indique um intervalo válido entre 1 e 30.000
                                  caracteres.
                                </p>
                              )}
                            </fieldset>
                          )}
                          <button
                            className={x.requested ? button : primary}
                            disabled={busy || (!x.requested && !valid)}
                            onClick={() =>
                              load({
                                action: "choose",
                                id: x.id,
                                selected: !x.requested,
                                brief: {
                                  ...range,
                                  days: scope === "recent" ? days : 14,
                                },
                              })
                            }
                          >
                            {x.requested
                              ? "Cancelar pedido"
                              : x.article &&
                                  Array.from(x.article).length >= range.min &&
                                  Array.from(x.article).length <= range.max
                                ? "Enviar minuta por e-mail"
                                : "Pedir redacção e envio por e-mail"}
                          </button>
                        </>
                      ) : (
                        <p className="text-sm">
                          Pedido indisponível. Verifique o estado editorial, as
                          opções da base e as preferências de envio.
                        </p>
                      )}
                    </div>
                  )}
                <label className="text-sm font-bold">
                  Estado editorial{" "}
                  <select
                    className="rounded border p-2"
                    disabled={busy || data.dispatch?.ids.includes(x.id)}
                    value={x.stage}
                    onChange={(e) =>
                      load({
                        action: "stage",
                        id: x.id,
                        stage: e.target.value as Stage,
                      })
                    }
                  >
                    {stages.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </label>
              </article>
            );
          })}
        </>
      )}
      {tab === "Preferências" && (
        <section className="rounded border bg-white p-4">
          <h2 className="font-serif text-2xl font-bold">Alertas e redacção</h2>
          <p className="my-3">
            O correio segue apenas para o endereço privado da direcção do PÁGINA
            UM.
          </p>
          {switches.map(([key, label]) => (
            <label key={key} className="flex items-center gap-3 border-t py-3">
              <input
                type="checkbox"
                className="h-5 w-5 accent-red-800"
                checked={edit[key]}
                onChange={(e) => change({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
          <label>
            Boletim a partir das{" "}
            <select
              value={edit.hour}
              className="rounded border p-2"
              onChange={(e) => change({ hour: Number(e.target.value) })}
            >
              {Array.from({ length: 24 }, (_, n) => (
                <option key={n} value={n}>
                  {String(n).padStart(2, "0")}h00
                </option>
              ))}
            </select>{" "}
            de Lisboa
          </label>
          <p className="my-3 text-sm">
            O boletim reúne até dez minutas seleccionadas na primeira passagem
            disponível depois da hora escolhida. Os pedidos caducam quando o
            facto ou a actualização atinge o limite escolhido. Pode cancelar até
            ao início do envio.
          </p>
          <p className="text-sm">
            Cada um dos cinco critérios vale até 20 pontos. A classificação de
            pistas anteriores do mesmo tema e base pode ajustar a nota em até
            cinco pontos. A qualidade da prova tem de atingir 16 pontos para
            admitir uma minuta.
          </p>
        </section>
      )}
      {tab === "Bases" && (
        <section>
          <h2 className="font-serif text-2xl font-bold">Bases acompanhadas</h2>
          <p className="my-2 text-sm">
            Desligar o alerta exclui a base do Radar e dos cruzamentos. A
            actualização da base continua. As preferências gerais prevalecem
            sobre as opções individuais. O CORPUS mantém-se autónomo.
          </p>
          <div className="my-3 flex flex-wrap gap-2">
            <button className={button} onClick={() => mass({ alert: true })}>
              Seleccionar todas
            </button>
            <button className={button} onClick={() => mass({ alert: false })}>
              Desmarcar todas
            </button>
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <label>
              Limiar{" "}
              <input
                type="number"
                min={0}
                max={100}
                className="w-20 rounded border p-2"
                value={minimum}
                onChange={(e) => setMinimum(Number(e.target.value))}
              />
            </label>
            <button
              className={button}
              disabled={
                !Number.isInteger(minimum) || minimum < 0 || minimum > 100
              }
              onClick={() => mass({ minimum })}
            >
              Aplicar a todas as bases
            </button>
          </div>
          {Object.entries(edit.rules).map(([k, r]) => {
            const patch = (x: Partial<typeof r>) =>
              change({ rules: { ...edit.rules, [k]: { ...r, ...x } } });
            return (
              <fieldset
                key={k}
                className="mb-3 rounded border border-stone-300 bg-white px-3 pb-3 pt-1"
              >
                <legend className="max-w-full break-words px-1 font-bold">
                  {names[k]}
                </legend>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  {(["alert", "pitch", "draft"] as const).map((field, i) => (
                    <label
                      className="flex items-center gap-2 text-sm"
                      key={field}
                    >
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-red-800"
                        checked={r[field]}
                        disabled={
                          field !== "alert" && (!r.alert || !edit[field])
                        }
                        onChange={(e) => patch({ [field]: e.target.checked })}
                      />
                      {["Alertas", "Pistas", "Minutas"][i]}
                    </label>
                  ))}
                  <label className="text-sm sm:ml-auto">
                    Mínimo{" "}
                    <input
                      type="number"
                      min={0}
                      max={100}
                      className="w-20 rounded border p-2"
                      value={r.minimum}
                      onChange={(e) =>
                        patch({ minimum: Number(e.target.value) })
                      }
                    />{" "}
                    / 100
                  </label>
                </div>
              </fieldset>
            );
          })}
        </section>
      )}
      {tab !== "Pistas" && (
        <div className="sticky bottom-0 flex flex-wrap items-center gap-3 border-t bg-white p-3 shadow">
          <button
            className={primary}
            disabled={
              busy ||
              !dirty ||
              Object.values(edit.rules).some(
                (r) =>
                  !Number.isInteger(r.minimum) ||
                  r.minimum < 0 ||
                  r.minimum > 100
              )
            }
            onClick={() => load({ action: "settings", settings: edit })}
          >
            Guardar alterações
          </button>
          <span className="text-sm">
            {msg || (dirty ? "Por guardar" : "Configuração actual")}
          </span>
        </div>
      )}
    </>
  );
}
