import { decodeAdmissionEpisodes } from "../../../datapolis/perguntas/internamentos";
import { fresh } from "./motor";
import { gunzipSync } from "node:zlib";
import { catalog } from "../catalogo";
import { tradicional } from "@/projectos/ortografia/grafia";
import { pharmacovigilanceSlug, reportSeriesPath, infarmedRows, type InfarmedSeries } from "@/projectos/farmacovigilancia";

export type Point = [string, number];
export type Signal = {
  label: string;
  points: Point[];
  unit: string;
  key: string;
  updated?: string;
  source?: string;
  family?: string;
};
export type Feed = {
  series: Signal[];
  events: unknown[];
  scope: string;
  partial: boolean;
  release?: string;
};

async function download(url: URL, signal: AbortSignal) {
  const res = await fetch(url.href, {
    cache: "no-store",
    redirect: "error",
    signal,
  });
  if (!res.ok || !res.body) throw Error("unavailable");
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 16000000) {
      await reader.cancel();
      throw Error("size");
    }
    chunks.push(value);
  }
  const b = Buffer.concat(chunks);
  return b[0] === 31 && b[1] === 139
    ? gunzipSync(b, { maxOutputLength: 32000000 })
    : b;
}
export async function inspect(
  slug: string,
  clock: Date,
  signal: AbortSignal
): Promise<Feed> {
  const root = new URL(
    slug === "atlas-imigracao"
      ? "https://atlas-imigracao-pagina-um.pav-1969.chatgpt.site"
      : catalog[slug].probe
  );
  const get = async <T>(path = root.pathname): Promise<T> => {
    const url = new URL(path, root);
    if (url.origin !== root.origin) throw Error("origin");
    const text = (await download(url, signal)).toString().trim();
    return JSON.parse(
      path === "/data.js"
        ? text.replace(/^window\.SAD_DATA\s*=\s*/, "").replace(/;$/, "")
        : path === "/"
          ? (text.match(
              /<script id="data" type="application\/json">([\s\S]*?)<\/script>/
            )?.[1] ?? "")
          : text
    );
  };
  const year = clock.getUTCFullYear();
  const feed: Feed = { series: [], events: [], scope: "", partial: false };
  const add = (
    label: string,
    values: Point[],
    unit = "",
    key = label,
    meta: Partial<Pick<Signal, "source" | "updated" | "family">> = {}
  ) => {
    const points = values
      .filter(
        ([t, n]) =>
          /^\d{4}(?:-Q[1-4]|(-\d\d){0,2})$/.test(t) &&
          Number(t.slice(0, 4)) <= year &&
          Number.isFinite(n)
      )
      .sort(([a], [b]) => a.localeCompare(b));
    if (points.length)
      feed.series.push({
        ...meta,
        key,
        label: tradicional(label),
        unit,
        points,
      });
  };
  const counts = (label: string, dates: string[], unit: string) => {
    const totals = new Map<string, number>();
    for (const date of dates) totals.set(date, (totals.get(date) ?? 0) + 1);
    add(label, Array.from(totals.entries()), unit);
  };
  switch (slug) {
    case pharmacovigilanceSlug: {
      const rows = infarmedRows(await get<InfarmedSeries>(reportSeriesPath));
      feed.scope = "Notificações anuais recebidas pelo Sistema Nacional de Farmacovigilância";
      add(feed.scope, rows.map(([year, reports]) => [year, reports]), "notificações", "infarmed-anual", {
        source: new URL(reportSeriesPath, root).href,
      });
      break;
    }
    case "governantes-e-as-suas-redes": {
      const rows = await get<(string | number | null)[][]>(
        "/dados/datapolis/percursos.json"
      );
      const edition = await get<{ externalRecords: number }>();
      if (!Array.isArray(rows) || !rows.length || rows.length !== edition.externalRecords)
        throw Error("edition");
      feed.scope = "Inícios documentados de funções externas com data completa";
      feed.partial = true;
      feed.events = rows.flatMap(([person, entity, role, , , start, , , note, , url]) => {
        if (typeof start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(start))
          return [];
        if (!person || !entity || !role || typeof url !== "string" || !url.startsWith("https://"))
          throw Error("format");
        return [{
          date: start,
          title: person + " · " + entity,
          detail: [role, note].filter(Boolean).join(" · "),
          url,
        }];
      });
      break;
    }
    case "fora-de-ordem": {
      const rows = await get<(string | null)[][]>(
        "/dados/datapolis/registos.json"
      );
      const edition = await get<{ recordCount: number }>();
      if (!Array.isArray(rows) || !rows.length || rows.length !== edition.recordCount)
        throw Error("edition");
      feed.scope = "Linguagem de confronto nos plenários · registos revistos";
      feed.partial = true;
      feed.events = rows.map((row) => {
        const [date, name, party, , category] = row;
        const url = row[22];
        if (
          !date || !name || !party || !category || !row[10] ||
          !url?.startsWith("https://debates.parlamento.pt/")
        )
          throw Error("format");
        return {
          date,
          title: name + " (" + party + ") · " + category,
          detail: row[10],
          url,
        };
      });
      break;
    }
    case "empresas-em-rede": {
      const data = await get<{
        events: { date: string; title: string; subject: string; reference: string; url: string }[];
      }>("/dados/actos.json");
      feed.scope = "Actos societários documentados · cobertura parcial";
      feed.partial = true;
      feed.events = data.events.map((e) => ({
        date: e.date,
        title: e.subject + " · " + e.title,
        detail: e.reference,
        url: e.url,
      }));
      break;
    }
    case "casos-de-politica":
      feed.scope = "Actos processuais datados";
      break;
    case "natal-em-contas":
      feed.scope =
        "Publicações no BASE · contratos de Natal, preços e adjudicatários";
      break;
    case "deliberacoes-erc":
    case "pareceres-cada":
    case "caderno-parlamentar": {
      const parliament = slug === "caderno-parlamentar";
      feed.scope = parliament
        ? "Perguntas parlamentares"
        : slug === "deliberacoes-erc"
          ? "Deliberações e decisões"
          : "Pareceres e matérias de acesso";
      feed.events = await get<unknown[]>(
        parliament ? "/data/idp/actos-questions.json" : root.pathname
      );
      if (!Array.isArray(feed.events) || !feed.events.length)
        throw Error("format");
      break;
    }
    case "atlas-da-jurisprudencia": {
      const data = await get<{
        courts: Record<string, string>;
        preview: [number, string, string][];
      }>();
      feed.scope = "Decisões recentes em destaque no índice de jurisprudência";
      feed.events = data.preview.map(([date, court, number]) => ({
        title: data.courts[court] + " · Processo " + number,
        date: String(date).replace(/^(....)(..)(..)$/, "$1-$2-$3"),
        url: "https://paginaum.pt/projectos/justica/atlas-da-jurisprudencia",
      }));
      break;
    }
    case "atlas-da-seguranca": {
      feed.scope = "Criminalidade geral, violenta e por tipo";
      for (const path of [
        "/dados/rasi-portugal.json",
        "/dados/rasi-tipos.json",
      ]) {
        const d = await get<{
          labels: string[][];
          s: [number[], [number, number][]][];
        }>(path);
        for (const [ids, rows] of d.s)
          add(
            d.labels[0][ids[0]],
            rows.map(([t, n]) => [String(t), n]),
            "participações",
            path + ids.join("-")
          );
      }
      break;
    }
    case "atlas-demografico": {
      feed.scope = "População, nascimentos, óbitos e fecundidade";
      const { versao } = await get<{ versao: string }>();
      if (!/^[a-f0-9]{64}$/.test(versao)) throw Error("edition");
      for (const [id, title] of Object.entries({
        pop: "População residente",
        births: "Nados-vivos",
        deaths: "Óbitos",
        totalFertility: "Índice sintético de fecundidade",
      })) {
        const d = await get<{ years: number[]; rows: { PT: number[] } }>(
          "/edicoes/" + versao + "/dados/indicadores/" + id + ".json"
        );
        add(
          title + " em Portugal",
          d.years.map((t, i) => [String(t), d.rows.PT[i]])
        );
      }
      break;
    }
    case "atlas-imigracao": {
      feed.scope = "Segurança Social · contribuintes estrangeiros";
      const { monthly: m } = await get<{
        monthly: {
          periods: string[];
          version: string;
          tables: { id: string; rows: { key: string[]; values: number[] }[] }[];
        };
      }>("/dados/seguranca-social.json");
      feed.release = m.version;
      for (const r of m.tables.find((x) => x.id === "Q1")!.rows)
        add(
          "Contribuintes estrangeiros · " + r.key[0],
          m.periods.map((p, i) => [p, r.values[i]]),
          "pessoas"
        );
      break;
    }
    case "atlas-da-mortalidade": {
      feed.scope = "Óbitos diários · Portugal";
      const { daily: d } = await get<{
        daily: { dates: string[]; series: { id: string; values: number[] }[] };
      }>();
      const values = d.series.find((x) => x.id === "pt")!.values;
      add(
        "Óbitos diários em Portugal",
        d.dates
          .slice(-400)
          .map((t, i, a) => [t, values[d.dates.length - a.length + i]]),
        "óbitos"
      );
      try {
        const v = await get<{
          dates: string[];
          series: {
            label: string;
            group: string;
            sourceUrl: string;
            values: unknown[];
          }[];
          columns: string[];
        }>("/api/vigilancia");
        if (
          !v.series.some((x) => x.group === "national") ||
          v.columns[4] !== "excess" ||
          v.columns[0] !== "observed" ||
          v.columns[1] !== "baseline"
        )
          throw Error("format");
        feed.events = v.series.map((x) => ({
          label: x.label,
          group: x.group,
          url: x.sourceUrl,
          rows: v.dates
            .slice(-30)
            .map((d, i, a) => [d, x.values[v.dates.length - a.length + i]]),
        }));
        feed.scope +=
          " · vigilância por idade e região (" + v.series.length + " séries)";
        if (!v.dates.some((d) => fresh(d, clock))) feed.partial = true;
      } catch {
        feed.partial = true;
      }
      break;
    }
    case "observatorio-das-urgencias": {
      feed.scope = "Episódios, abandonos e permanências de seis ou mais horas";
      const { version } = await get<{ version: string }>();
      if (!/^[a-f0-9]{20}$/.test(version)) throw Error("edition");
      const dir = "/data/v/" + version + "/";
      const core = await get<{ columns: string[]; months: string[] }>(
        dir + "core.json"
      );
      const rows: (number | string)[][] = [];
      for (const m of core.months.slice(-2)) {
        if (!/^\d{4}-\d{2}$/.test(m)) throw Error("period");
        rows.push(
          ...(await get<(number | string)[][]>(dir + "daily/" + m + ".json"))
        );
      }
      for (const [k, name] of Object.entries({
        episodios: "Episódios",
        abandonos: "Abandonos",
        permanencia_6h: "Permanências de seis ou mais horas",
      })) {
        const i = core.columns.indexOf(k),
          totals = new Map<string, number>();
        for (const r of rows)
          if (typeof r[i] === "number")
            totals.set(
              String(r[0]),
              (totals.get(String(r[0])) ?? 0) + Number(r[i])
            );
        add(name + " nos serviços com reporte", Array.from(totals.entries()));
      }
      break;
    }
    case "atlas-dos-internamentos": {
      feed.scope = "Internamentos anuais · todas as unidades";
      const d = await get<{
        width: number;
        years: number[];
        units: unknown[];
      }>();
      const b = await download(new URL("/dados/b0.atlas", root), signal);
      add("Internamentos em todas as unidades", decodeAdmissionEpisodes(d, b), "episódios");
      break;
    }
    case "beneficios-fiscais-portugal": {
      feed.scope = "Benefícios líquidos e beneficiários por ano";
      const d = await get<{
        stats: Record<string, { net: number; n: number }>;
      }>();
      add(
        "Benefícios fiscais líquidos",
        Object.entries(d.stats).map(([y, v]) => [y, v.net / 100]),
        "€"
      );
      add(
        "Beneficiários fiscais",
        Object.entries(d.stats).map(([y, v]) => [y, v.n])
      );
      break;
    }
    case "atlas-dos-apoios-publicos": {
      feed.scope = "Apoios públicos anuais · montantes e registos";
      const d = await get<{ years: { y: number; n: number; v: number }[] }>();
      add(
        "Valor dos apoios públicos registados",
        d.years.map((x) => [String(x.y), x.v / 100]),
        "€"
      );
      add(
        "Apoios públicos registados",
        d.years.map((x) => [String(x.y), x.n])
      );
      break;
    }
    case "patrimonio-publico-doado": {
      feed.scope = "Cedências e doações por ano";
      const d = await get<{ records: { year: number }[] }>();
      counts(
        "Cedências e doações no arquivo",
        d.records.map((r) => String(r.year)),
        "registos"
      );
      break;
    }
    case "transparencia-dos-media": {
      feed.scope = "Contas e formulários anuais de entidades dos media";
      const d = await get<{
        coberturaAnual: Record<string, { contas: number; formularios: number }>;
      }>("/dados/panorama.json");
      for (const k of ["contas", "formularios"] as const)
        add(
          k === "contas"
            ? "Contas anuais no arquivo dos media"
            : "Formulários dos media no arquivo",
          Object.entries(d.coberturaAnual).map(([y, x]) => [y, x[k]])
        );
      break;
    }
    case "estado-em-contas": {
      feed.scope = "Conta Geral do Estado · receita, despesa e saldo";
      const { series } = await get<{ series: string }>("/data/manifest.json");
      if (!/^series-[a-f0-9]+\.bin$/.test(series)) throw Error("edition");
      const data = await get<
        {
          ph: string;
          basis?: string;
          p: string;
          s: string;
          y: number;
          v: number;
        }[]
      >("/data/" + series);
      for (const [id, title] of Object.entries({
        "ac-receita": "Receita efectiva",
        "ac-despesa": "Despesa efectiva",
        "ac-saldo": "Saldo global",
      }))
        add(
          title + " da Administração Central",
          data
            .filter((x) => x.ph === "conta" && x.p === "A" && x.s === id)
            .map((x) => [String(x.y), x.v]),
          "€"
        );
      feed.scope += " · execução acumulada das Administrações Públicas";
      for (const [id, title] of Object.entries({
        "ap-despesa": "Despesa efectiva",
        "ap-receita": "Receita efectiva",
        "ap-saldo": "Saldo global",
      })) {
        const periods = new Map<string, number>();
        for (const x of data)
          if (
            x.ph === "execucao" &&
            x.s === id &&
            /^M[01]\d$/.test(x.p) &&
            x.basis === "acumulado"
          )
            periods.set(x.y + "-" + x.p.slice(1), x.v);
        if (periods.size)
          add(
            title + " acumulada das Administrações Públicas",
            Array.from(periods),
            "€",
            id
          );
        else feed.partial = true;
      }
      break;
    }
    case "memoria-economica-portugal": {
      feed.scope = "Retrato anual da economia portuguesa e do emprego · seis indicadores";
      const indicators = await get<{
        id: string;
        label: string;
        unit: string;
        scale: number;
        years: Record<string, number>;
      }[]>("/dados/retrato.json");
      for (const indicator of indicators) {
        add(
          indicator.label,
          Object.entries(indicator.years).map(([period, value]) => [period, value * indicator.scale]),
          indicator.unit,
          indicator.id,
          { source: "https://bpstat.bportugal.pt/serie/" + indicator.id }
        );
      }
      break;
    }
    case "memoria-estatistica-portugal": {
      feed.scope =
        "Séries anuais, mensais e trimestrais · Eurostat e outras fontes · variantes do INE com actualização recente";
      type Index = {
        id: string;
        b: string;
        n: string;
        u?: string;
        k: string;
        q: string;
        g: string;
      };
      type Meta = { updated?: string; links?: string[][]; variants?: number };
      type Values = [string, number, string?][];
      const index = await get<Index[]>("/dados/indice.json");
      const groups = new Map<string, Index[]>();
      for (const x of index)
        if (
          x.k === "S" &&
          ["Anual", "Mensal", "Trimestral"].includes(x.q) &&
          /^\d{2}$/.test(x.b)
        ) {
          if (!groups.has(x.b)) groups.set(x.b, []);
          groups.get(x.b)!.push(x);
        }
      const jobs: (() => Promise<void>)[] = [];
      for (const [b, list] of Array.from(groups))
        jobs.push(async () => {
          const [dict, refs] = await Promise.all([
            get<Record<string, Values>>("/dados/v-" + b + ".json"),
            get<Record<string, Meta>>("/dados/f-" + b + ".json"),
          ]);
          for (const x of list) {
            const ref = refs[x.id];
            if (!ref) {
              feed.partial = true;
              continue;
            }
            const updated = ref.updated?.replace(
              /^(\d\d)-(\d\d)-(\d{4})$/,
              "$3-$2-$1"
            );
            const source = ref.links?.find((l) =>
              /^https:\/\/(?:www\.ine\.pt|ec\.europa\.eu)\//.test(l[1])
            )?.[1];
            const save = (rows: Values, key = x.id, suffix = "") => {
              const points: Point[] = rows
                .filter((r) => r[2] !== "n")
                .map(([t, v]) => [String(t), v]);
              add(x.n + suffix, points, x.u ?? "", key, {
                updated,
                source,
                family: x.g || x.n,
              });
            };
            if (Array.isArray(dict[x.id])) save(dict[x.id]);
            else if (
              /^ine-\d+$/.test(x.id) &&
              updated &&
              fresh(updated, clock)
            ) {
              jobs.push(async () => {
                const variants = await get<
                  { id: string; n: string; b: number }[]
                >("/dados/var-" + x.id + ".json");
                if (!variants.length) feed.partial = true;
                for (const block of Array.from(
                  new Set(variants.map((v) => v.b))
                )) {
                  if (!Number.isSafeInteger(block)) throw Error("block");
                  const vals = await get<Record<string, { rows: Values }>>(
                    "/dados/val-" + x.id + "-" + block + ".json"
                  );
                  for (const v of variants.filter((v) => v.b === block)) {
                    if (vals[v.id]?.rows)
                      save(vals[v.id].rows, v.id, " · " + v.n);
                    else feed.partial = true;
                  }
                }
              });
            } else if (
              !x.id.startsWith("ine-") &&
              updated &&
              fresh(updated, clock)
            )
              feed.partial = true;
          }
        });
      await Promise.all(
        Array.from({ length: 7 }, async () => {
          while (jobs.length && !signal.aborted) {
            try {
              await jobs.shift()!();
            } catch {
              feed.partial = true;
            }
          }
        })
      );
      if (jobs.length || signal.aborted) feed.partial = true;
      break;
    }
    case "mapa-das-emissoes-industriais": {
      feed.scope = "Quantidades declaradas por poluente e meio";
      const d = await get<{
        pollutants: { name: string; id: number }[];
        records: number[][];
      }>();
      const sums = new Map<string, Map<string, number>>();
      for (const [, y, i, m, v] of d.records) {
        const p = d.pollutants[i];
        if (!p || !Number.isFinite(v)) continue;
        const k = p.name + " · " + ["ar", "água", "solo", "águas residuais"][m];
        if (!sums.has(k)) sums.set(k, new Map());
        const byYear = sums.get(k)!;
        byYear.set(String(y), (byYear.get(String(y)) ?? 0) + v);
      }
      sums.forEach((v, k) =>
        add("Emissões declaradas de " + k, Array.from(v.entries()), "kg")
      );
      break;
    }
    case "atlas-associacoes-ambiente": {
      feed.scope = "Contas das associações e imprensa";
      const d = await get<{
        orgs: {
          name: string;
          short: string;
          metrics: {
            metricLabel: string;
            metric: string;
            year: number;
            value: number;
          }[];
        }[];
        press: { date: string; title: string; url: string }[];
      }>();
      feed.events = d.press;
      for (const x of d.orgs) {
        const metrics = new Map<string, Point[]>();
        for (const m of x.metrics ?? []) {
          if (!metrics.has(m.metricLabel)) metrics.set(m.metricLabel, []);
          metrics.get(m.metricLabel)!.push([String(m.year), m.value]);
        }
        metrics.forEach((pts, k) =>
          add((x.short || x.name) + " · " + k, pts, "€", x.name + "-" + k)
        );
      }
      break;
    }
    case "atlas-do-futebol": {
      feed.scope = "Resultados da competição principal do Atlas";
      const d = await get<{
        default: [string, string];
        comps: { id: string; n: string; y: [string, number][] }[];
      }>("/data/catalogo.pack");
      const [code, season] = d.default;
      const comp = d.comps.find((c) => c.id === code)!;
      const part = comp.y.find((v) => v[0] === season)![1];
      if (!/^[a-f0-9]{14}$/.test(code) || !Number.isInteger(part))
        throw Error("edition");
      const matches = (
        await get<Record<string, { t: string[]; m: number[][]; url: string }>>(
          "/data/e/" + code + "-" + part + ".pack"
        )
      )[season];
      feed.events = matches.m
        .filter(
          (r) =>
            Number.isInteger(r[3]) &&
            Number.isInteger(r[4]) &&
            r[3] >= 0 &&
            r[4] >= 0
        )
        .map(([t, h, a, x, y]) => ({
          date: String(t).replace(/^(....)(..)(..)$/, "$1-$2-$3"),
          title:
            comp.n +
            " · " +
            matches.t[h] +
            " " +
            x +
            "–" +
            y +
            " " +
            matches.t[a],
          detail:
            "Resultado da época " +
            season +
            ". Diferença de " +
            Math.abs(x - y) +
            " golos.",
          url: matches.url,
          margin: Math.abs(x - y),
          goals: x + y,
        }));
      break;
    }
    case "portugal-mineiro": {
      feed.scope = "Processos mineiros e identificadores das camadas da DGEG";
      const d = await get<{
        processes: number;
        layers: Record<string, number[]>;
        absent: string[];
      }>();
      if (!Number.isInteger(d.processes) || !Object.keys(d.layers).length)
        throw Error("format");
      feed.scope += " · " + d.processes + " processos";
      for (const [k, list] of Object.entries(d.layers))
        add(
          "Identificadores mineiros na camada " + k,
          [[String(year), list.length]],
          "identificadores"
        );
      break;
    }
    case "cinema-portugues-em-contas": {
      feed.scope = "Estreias de filmes por ano";
      const d = await get<{
        films: (string | number | null)[][];
        dictionary: string[];
      }>();
      counts(
        "Filmes no arquivo por ano",
        d.films.map((r) => String(r[1])),
        "filmes"
      );
      feed.events = d.films
        .filter((r) => r[5])
        .map((r) => ({
          date: r[5],
          title: typeof r[0] === "number" ? d.dictionary[r[0]] : r[0],
        }));
      break;
    }
    case "escolas-em-contexto": {
      feed.scope =
        "Resultados observados por ciclo · escolas com pelo menos 30 alunos";
      for (const k of ["1c", "2c", "3c", "prof", "ch"]) {
        const d = await get<
          Record<string, Record<string, { n: number; o: number | null }>>
        >("/data/escolas-" + k + ".json");
        const years = new Map<string, number[]>();
        for (const school of Object.values(d))
          for (const [y, v] of Object.entries(school)) {
            if (v.n >= 30 && typeof v.o === "number") {
              if (!years.has(y)) years.set(y, []);
              years.get(y)!.push(v.o);
            }
          }
        add(
          "Média simples das taxas observadas por escola · " + k,
          Array.from(years, ([y, a]) => [
            y,
            a.reduce((x, n) => x + n, 0) / a.length,
          ]),
          "%"
        );
      }
      break;
    }
    case "atlas-dos-cursos-superiores": {
      feed.scope =
        "Oferta de cursos por tipo de ensino nas edições dos últimos três anos";
      const areas = new Map<string, Point[]>();
      for (const y of [year - 2, year - 1, year]) {
        try {
          const { rows } = await get<{ rows: string[][] }>(
            "/dados/percurso/" + y + ".json"
          );
          const totals = new Map<string, number>();
          for (const r of rows)
            if (r[7]) totals.set(r[7], (totals.get(r[7]) ?? 0) + 1);
          totals.forEach((v, k) => {
            if (!areas.has(k)) areas.set(k, []);
            areas.get(k)!.push([String(y), v]);
          });
        } catch {
          feed.partial = true;
        }
      }
      areas.forEach((v, k) => add("Registos de cursos no ensino " + k, v));
      break;
    }
    case "sad-em-contas": {
      feed.scope = "Incidências e documentos das sociedades desportivas";
      const d = await get<{
        events: {
          date: string;
          title: string;
          club: string;
          detail: string;
          source: string;
        }[];
        societies: { documents: { year: string }[] }[];
      }>();
      feed.events = d.events.map((x) => ({
        ...x,
        title: x.club + " · " + x.title,
        url: x.source,
      }));
      counts(
        "Documentos no catálogo das sociedades desportivas",
        d.societies.flatMap((x) => (x.documents ?? []).map((v) => v.year)),
        "documentos"
      );
      break;
    }
    default:
      throw Error("adapter");
  }
  if (
    !feed.series.length &&
    !feed.events.length &&
    !["casos-de-politica", "natal-em-contas"].includes(slug)
  )
    throw Error("empty");
  return feed;
}
