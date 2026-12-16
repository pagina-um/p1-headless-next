"use client";
import { useEffect, useRef, useState } from "react";
import { num } from "../perguntas/modelo";
import { advance, validateStep, type Position } from "./percurso";
import type { Result } from "./tipos";
type Found = Position & { count: number; digest: string };
type RecordBook = {
  next: Position | null;
  read: number;
  found: number;
  hits: Found[];
};
const fresh = (): RecordBook => ({
  next: { a: 0, b: 0 },
  read: 0,
  found: 0,
  hits: [],
});
const style =
  "rounded border border-stone-400 bg-white px-3 py-2 font-semibold hover:border-black disabled:opacity-40";
export function Arquivo({
  data,
  load,
  open,
  disabled,
}: {
  data: Result;
  load: (p: Position, signal: AbortSignal) => Promise<Result>;
  open: (p: Found) => void;
  disabled: boolean;
}) {
  const [state, show] = useState(fresh),
    [running, mark] = useState(false),
    [error, fail] = useState(""),
    [page, move] = useState(0);
  const control = useRef<AbortController | null>(null),
    seen = useRef(new Map<string, string>());
  useEffect(() => () => control.current?.abort(), []);
  const dual = data.sources.length === 2,
    expected = data.sources.reduce((n, s) => n * (s.parts || 0), 1);
  async function scan(restart = false) {
    const ac = new AbortController();
    control.current = ac;
    mark(true);
    fail("");
    let record = restart ? fresh() : state;
    if (restart) {
      seen.current.clear();
      move(0);
      show(record);
    }
    try {
      while (record.next && !ac.signal.aborted) {
        const pos = record.next;
        const r = await load(pos, ac.signal);
        if (ac.signal.aborted) break;
        validateStep(seen.current, pos, r, dual);
        const found = record.found + r.total;
        if (!Number.isSafeInteger(found))
          throw Error(
            "O total excede a precisão disponível. Delimite o período."
          );
        record = {
          next: advance(r),
          found,
          read: record.read + 1,
          hits: r.total
            ? record.hits.concat({ ...pos, count: r.total, digest: r.digest })
            : record.hits,
        };
        show(record);
      }
    } catch (e) {
      if (!ac.signal.aborted) fail((e as Error).message);
    } finally {
      if (!ac.signal.aborted || control.current === ac) mark(false);
    }
  }
  return (
    <div className="my-4 space-y-3 border-l-4 border-stone-700 bg-stone-100 p-3">
      <strong>
        {dual ? "Cruzamento dos dois arquivos" : "Pesquisa no arquivo completo"}
      </strong>
      <p>
        Aplica os filtros desde a primeira parte
        {dual ? " a cada combinação das duas bases" : ""}.{" "}
        {expected
          ? num(expected) + (dual ? " combinações de partes." : " partes.")
          : "A fonte indica a cada passo se existem mais registos."}{" "}
        Para encurtar o percurso, seleccione o ano ou delimite a consulta na
        fonte. Mantenha esta página aberta.
      </p>
      <div className="flex flex-wrap gap-2">
        {running ? (
          <button className={style} onClick={() => control.current?.abort()}>
            Pausar percurso
          </button>
        ) : (
          <>
            {state.next && (
              <button
                className={style}
                disabled={disabled}
                onClick={() => scan()}
              >
                {state.read
                  ? "Continuar percurso"
                  : dual
                    ? "Cruzar todas as partes"
                    : "Pesquisar todas as partes"}
              </button>
            )}
            {(state.read > 0 || error) && (
              <button
                className={style}
                disabled={disabled}
                onClick={() => scan(true)}
              >
                Recomeçar percurso
              </button>
            )}
          </>
        )}
      </div>
      {(state.read > 0 || running || error) && (
        <p role="status">
          {state.next
            ? running
              ? "Em curso"
              : "Incompleto"
            : "Percurso concluído"}{" "}
          · {num(state.read)} {dual ? "combinações" : "partes"} verificadas ·{" "}
          {num(state.found)} {dual ? "pares" : "registos"}. As contagens incluem
          as linhas de cada parte, com as sobreposições da fonte.
        </p>
      )}
      {error && (
        <p role="alert" className="font-semibold text-[#9d0010]">
          {error} O percurso parou antes de contar esta parte.
        </p>
      )}
      {state.hits.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {page > 0 && (
            <button className={style} onClick={() => move(page - 1)}>
              Resultados anteriores
            </button>
          )}
          {state.hits.slice(page * 8, (page + 1) * 8).map((hit) => (
            <button
              className={style}
              key={hit.a + "-" + hit.b}
              disabled={disabled}
              onClick={() => {
                control.current?.abort();
                open(hit);
              }}
            >
              Abrir A{hit.a + 1}
              {dual ? " × B" + (hit.b + 1) : ""} · {num(hit.count)}
            </button>
          ))}
          {state.hits.length > (page + 1) * 8 && (
            <button className={style} onClick={() => move(page + 1)}>
              Mais resultados
            </button>
          )}
        </div>
      )}
    </div>
  );
}
