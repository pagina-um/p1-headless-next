"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Consulta } from "./Consulta";
import { Grafico, Quadro } from "./perguntas/Prova";
import { showDate, type Plan, type Answer } from "./perguntas/modelo";

const samples = [
  [
    "Segurança",
    "Quantos crimes foram registados no concelho de Lisboa em 2024?",
  ],
  ["Economia", "Em que ano caiu mais o PIB real português?"],
  [
    "Saúde",
    "Em que urgência houve maior espera com pulseira amarela na última quinzena disponível?",
  ],
  ["População", "Quantas pessoas viviam no concelho de Braga em 2021?"],
] as const;
export function Pergunte() {
  const [query, setQuery] = useState(""),
    [busy, setBusy] = useState(false),
    [answer, setAnswer] = useState<Answer | null>(null),
    [preset, setPreset] = useState<{
      project: string;
      id: string;
      year: string;
    }>(),
    [submitted, setSubmitted] = useState("");
  const ref = useRef<AbortController | null>(null);
  useEffect(() => () => ref.current?.abort(), []);
  async function ask(raw: string, plan?: Plan) {
    const text = raw.trim();
    if (!plan && (text.length < 5 || text.length > 320)) return;
    ref.current?.abort();
    const controller = new AbortController();
    ref.current = controller;
    if (!plan) setQuery(text);
    setSubmitted(text);
    setBusy(true);
    setAnswer(null);
    try {
      const response = await fetch("/datapolis/perguntas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(plan ? { plan } : { question: text }),
        signal: controller.signal,
      });
      const data = (await response.json()) as Answer;
      if (!controller.signal.aborted)
        setAnswer(
          data.text
            ? data
            : { text: "Não foi possível concluir a consulta. Volta a tentar." }
        );
    } catch {
      if (!controller.signal.aborted)
        setAnswer({
          text: "A ligação foi interrompida. Podes repetir a pergunta.",
        });
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    void ask(query);
  }
  return (
    <section
      aria-labelledby="pergunte-titulo"
      className="my-7 border-y border-stone-300 bg-[#f7f6f2] px-4 py-5 sm:px-7 md:my-8 md:py-7"
    >
      <div className="max-w-4xl">
        <h2
          id="pergunte-titulo"
          className="font-serif text-3xl font-bold tracking-tight text-stone-950 sm:text-4xl"
        >
          Pergunte ao DataPolis
        </h2>
        <p className="mt-2 text-base text-stone-700">
          Consulte as bases do PÁGINA UM e veja os dados que sustentam a
          resposta.
        </p>
        <form
          onSubmit={submit}
          className="mt-4 flex flex-col gap-2 sm:flex-row"
        >
          <label htmlFor="pergunta-datapolis" className="sr-only">
            A sua pergunta
          </label>
          <input
            id="pergunta-datapolis"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            minLength={5}
            maxLength={320}
            required
            autoComplete="off"
            placeholder="O que gostaria de saber?"
            className="min-w-0 flex-1 rounded border border-stone-400 bg-white px-4 py-3 text-base text-stone-950 placeholder:text-stone-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#ae0010]"
          />
          <button
            disabled={busy || query.trim().length < 5}
            type="submit"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded bg-[#a60012] px-6 py-3 font-semibold text-white hover:bg-[#80000c] disabled:bg-stone-500"
          >
            Perguntar <ArrowRight size={17} aria-hidden />
          </button>
        </form>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="text-stone-600">Experimentar</span>
          {samples.map(([label, text]) => (
            <button
              type="button"
              key={label}
              onClick={() => void ask(text)}
              title={text}
              className="inline-flex min-h-8 items-center gap-1 font-semibold text-[#9d0010] underline underline-offset-4"
            >
              {label}
              <ArrowUpRight size={14} aria-hidden />
            </button>
          ))}
        </div>
        <Consulta preset={preset} busy={busy} ask={ask} />
        <div
          aria-live="polite"
          aria-atomic="true"
          className={busy ? "mt-4 text-sm text-stone-700" : "sr-only"}
        >
          {busy
            ? "A consultar as bases do DataPolis…"
            : answer
              ? "Consulta concluída."
              : ""}
        </div>
        {answer && (
          <article
            className="mt-5 min-w-0 border-t border-stone-300 pt-4"
            aria-label="Resposta à pergunta"
          >
            <p className="text-sm text-stone-600">{submitted}</p>
            <p className="mt-1 break-words font-serif text-xl font-semibold leading-snug text-stone-950 md:text-2xl">
              {answer.text}
            </p>
            {!!answer.suggestions?.length && (
              <div className="mt-3 space-y-2 text-sm">
                <p>Selecciona um quadro para afinar a consulta.</p>
                {answer.suggestions.map((s) => (
                  <button
                    type="button"
                    className="block text-left text-[#9d0010] underline"
                    key={s.project + "/" + s.id}
                    disabled={busy}
                    onClick={() => {
                      const years = submitted.match(/\b(?:19|20)\d{2}\b/g);
                      setPreset({
                        project: s.project,
                        id: s.id,
                        year: years?.length === 1 ? years[0] : "",
                      });
                    }}
                  >
                    {s.projectTitle} · {s.title}
                  </button>
                ))}
              </div>
            )}
            {answer.proof && (
              <>
                <p className="mt-2 text-sm text-stone-600">
                  {answer.project}
                  {answer.period ? " · " + answer.period : ""}
                </p>
                {answer.points && (
                  <Grafico
                    points={answer.points}
                    title={answer.title ?? ""}
                    unit={answer.unit}
                    highlight={answer.highlight}
                  />
                )}
                {answer.rows && answer.columns && (
                  <div className="mt-3">
                    <Quadro columns={answer.columns} rows={answer.rows} />
                  </div>
                )}
                <a
                  href={answer.proof}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-10 items-center gap-1 font-bold text-[#9d0010] underline underline-offset-4"
                >
                  {answer.points?.length
                    ? "Abrir gráfico e tabela de suporte"
                    : "Abrir a tabela de suporte"}{" "}
                  <ArrowUpRight size={16} aria-hidden />
                </a>
                {answer.date && (
                  <span className="ml-0 block text-xs text-stone-600 sm:ml-4 sm:inline">
                    Dados consultados em {showDate(answer.date)}
                  </span>
                )}
              </>
            )}
          </article>
        )}
      </div>
    </section>
  );
}
