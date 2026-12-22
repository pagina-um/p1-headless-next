import "server-only";
import { listRevistas } from "@/revistas/store";
import {
  calendarCount,
  lisbonDay,
  type Stats,
} from "@/revistas/analytics-core";
import { readStatistics } from "@/revistas/analytics-store";

const fmt = (n: number) => n.toLocaleString("pt-PT");

export async function CulturaDownloads({
  compact = false,
}: {
  compact?: boolean;
}) {
  let rows: Stats[], culturaIssues;
  try {
    culturaIssues = await listRevistas(true,true);
    rows = await readStatistics(
      culturaIssues.map((issue) => issue.number),
      "cultura"
    );
  } catch {
    return (
      <p role="alert" className="mt-4 p-4 bg-white border border-red-200">
        Suplemento Cultura · Contador indisponível. Tente consultar de novo.
      </p>
    );
  }
  const today = lisbonDay(new Date());
  return (
    <section className="mt-5 border-t-4 border-primary bg-white p-4 shadow-sm">
      <h2 className="font-serif text-xl font-bold">
        Suplemento Cultura · Downloads do PDF
      </h2>
      {rows.map((entry, i) => (
        <div
          key={entry.number}
          className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-3"
        >
          <div>
            <p className="text-sm font-bold">
              Edição n.º {entry.number} · {culturaIssues[i].headline}
            </p>
            <p className="text-xs text-stone-600">
              {culturaIssues[i].from.split("-").reverse().join("/")} ·{" "}
              {culturaIssues[i].pages ? culturaIssues[i].pages+" páginas" : "PDF"}
            </p>
          </div>
          <dl className="flex flex-wrap gap-5 tabular-nums">
            {[
              ["Total", entry.total],
              ["Hoje", calendarCount([entry], today)],
              ["Bloco da Cultura", entry.sources.homepage],
              ["Arquivo", entry.sources.arquivo],
              [
                "Outras origens",
                entry.total - entry.sources.homepage - entry.sources.arquivo,
              ],
            ].map(([label, n]) => (
              <div key={label}>
                <dt className="text-xs text-stone-600">{label}</dt>
                <dd className="text-xl font-bold">{fmt(Number(n))}</dd>
              </div>
            ))}
          </dl>
          {!compact && entry.last && (
            <p className="w-full text-xs text-stone-600">
              Última abertura em{" "}
              {new Date(entry.last).toLocaleString("pt-PT", {
                timeZone: "Europe/Lisbon",
              })}
            </p>
          )}
        </div>
      ))}
      <p className="mt-3 text-xs text-stone-600">
        Cada pedido de abertura do PDF conta uma vez. Um leitor pode voltar a
        abrir a revista. A conclusão da transferência não é verificada.
      </p>
    </section>
  );
}
