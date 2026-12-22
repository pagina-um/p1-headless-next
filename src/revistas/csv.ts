import { deskAuth, deskConfig, type Desk } from "@/revistas/desk";
import {
  editorialExportDenied,
  EDITORIAL_EXPORT_HEADERS,
} from "@/services/editorial-export-auth";
import { listRevistas } from "@/revistas/store";
import { readStatistics } from "@/revistas/analytics-store";
import {
  lisbonDay,
  SOURCES,
  DEVICES,
  WINDOWS,
  calendarCount,
  SOURCE_LABELS,
  DEVICE_LABELS,
} from "@/revistas/analytics-core";
export async function magazineCsv(request: Request, desk: Desk) {
  const { cultura } = deskConfig(desk);
  const auth = deskAuth(request.headers, desk);
  if (auth !== "ok") return editorialExportDenied(auth);
  try {
    const issues = await listRevistas(true, cultura);
    const q = new URL(request.url).searchParams.get("edicao");
    if (
      q !== null &&
      (!/^\d{1,6}$/.test(q) || !issues.some((i) => i.number === Number(q)))
    )
      return new Response("Edição inválida.", {
        status: 404,
        headers: EDITORIAL_EXPORT_HEADERS,
      });
    const selected =
      q === null ? issues : issues.filter((i) => i.number === Number(q));
    const stats = await readStatistics(
      selected.map((i) => i.number),
      cultura ? "cultura" : "semanal"
    );
    const now = new Date(),
      today = lisbonDay(now);
    const lines: string[][] = [
      [
        "edicao",
        "inicio_periodo",
        "fim_periodo",
        "metrica",
        "categoria_ou_data",
        "valor",
        "primeiro_registo_utc",
        "ultimo_registo_utc",
        "exportado_utc",
      ],
    ];
    for (const s of stats) {
      const issue = selected.find((i) => i.number === s.number)!;
      const push = (metric: string, category: string, count: number) =>
        lines.push([
          String(s.number),
          issue.from,
          issue.to,
          metric,
          category,
          String(count),
          s.first ? new Date(s.first).toISOString() : "",
          s.last ? new Date(s.last).toISOString() : "",
          now.toISOString(),
        ]);
      push("total", "todos", s.total);
      push("calendario", "hoje", calendarCount([s], today));
      push("calendario", "mes", calendarCount([s], today.slice(0, 7)));
      push("calendario", "ano", calendarCount([s], today.slice(0, 4)));
      for (const d of s.daily) push("dia", d.day, d.count);
      for (const k of SOURCES) push("origem", SOURCE_LABELS[k], s.sources[k]);
      for (const k of DEVICES)
        push("dispositivo", DEVICE_LABELS[k], s.devices[k]);
      if (s.first !== null)
        for (const w of WINDOWS)
          push("janela_desde_primeiro_registo", w, s.windows[w]);
    }
    const csv =
      "\uFEFF" +
      lines
        .map((row) =>
          row.map((v) => '"' + v.replace(/"/g, '""') + '"').join(";")
        )
        .join("\r\n") +
      "\r\n";
    return new Response(csv, {
      headers: {
        ...EDITORIAL_EXPORT_HEADERS,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="audiencias-' +
          (cultura ? "cultura" : "revistas") +
          "-" +
          today +
          '.csv"',
      },
    });
  } catch {
    return new Response("Estatísticas indisponíveis.", {
      status: 503,
      headers: EDITORIAL_EXPORT_HEADERS,
    });
  }
}
