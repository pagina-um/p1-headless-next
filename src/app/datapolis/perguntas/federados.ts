import { AsyncLocalStorage } from "node:async_hooks";
import { educationHealth } from "./educacao-saude";
import { migration, socialBook } from "./imigracao";
import { documents } from "./documentos";
import { discoverSecurity, securityEntry, readSecurity } from "./seguranca";
import { demographicEntries, readDemographic } from "./demografia";
import { archives, ArchiveScope } from "./arquivos";
// Read-only federation of registered public sources. No model-supplied URLs,
// arbitrary SQL, private datasets or execution of downloaded JavaScript.
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import {
  priorityCatalogue,
  economicEntry,
  readEconomic,
  discoverEconomic,
} from "./prioritarios";
import {
  discoverStatistics,
  statisticalEntry,
  readStatistics,
  StatisticalScope,
} from "./estatistica";
import {
  clinicalEntry,
  readClinical,
  HospitalScope,
  admissionEntries,
  admissionEntry,
  readAdmissions,
} from "./internamentos";
import { purchases } from "./compras";
import {
  directoryRows, infarmedRows, medicineDirectoryPath, reportSeriesPath,
  pharmacovigilanceSlug, type MedicineDirectory, type InfarmedSeries,
} from "@/projectos/farmacovigilancia";
import { catalog } from "../../admin/datapolis/catalogo";
import { PROJECTOS, projectoHref } from "@/projectos/registry";
import {
  portion,
  fold,
  operations,
  type Catalogue,
  type Cell,
  type Column,
  type Datum,
  type Entry,
  type Plan,
} from "./modelo";

const col = (name: string, type: Column[1] = "text", unit = ""): Column => [
  name,
  type,
  unit,
];
type Op = Plan["op"];
type Data = { rows: Cell[][]; source: string; note?: string };
type Adapter = { entry: Entry; read: (p: Plan) => Promise<Data> };
export class SourceScope extends Error {}
const assert = (ok: unknown, message = "Invalid source edition"): void => {
  if (!ok) throw Error(message);
};
const number = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
function origin(slug: string): string {
  if (slug === "corpus" || !Object.hasOwn(catalog, slug))
    throw Error("Source not registered");
  if (slug === "atlas-imigracao")
    return "https://atlas-imigracao-pagina-um.pav-1969.chatgpt.site";
  const u = new URL(catalog[slug].probe);
  assert(u.protocol === "https:");
  return u.origin;
}
async function bytes(
  slug: string,
  pathname: string,
  timeout = 10000,
  max = 24000000
) {
  const u = new URL(pathname, origin(slug));
  assert(
    u.origin === origin(slug) &&
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      !u.hash
  );
  const res = await fetch(u, {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok || !res.body) throw Error("Public source unavailable");
  const reader = res.body.getReader(),
    chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      throw Error("Public source exceeds scan budget");
    }
    chunks.push(value);
  }
  const b = Buffer.concat(chunks);
  return b[0] === 31 && b[1] === 139
    ? gunzipSync(b, { maxOutputLength: max })
    : b;
}
export async function purchaseData(path: string): Promise<unknown> {
  if (
    path !== "/datapolis-manifest.json" &&
    !/^\/data\/(?:list|item|registos)\?/.test(path)
  )
    throw Error("Invalid route");
  return json("o-estado-compra", path, 22000);
}
const batchStore = new AsyncLocalStorage<Map<string, unknown>>();
export function withinBatch<T>(run: () => Promise<T>) {
  return batchStore.run(new Map(), run);
}
async function json<T>(
  slug: string,
  path: string,
  timeout?: number
): Promise<T> {
  const cache = batchStore.getStore();
  const key = slug + "/" + path;
  if (cache?.has(key)) return cache.get(key) as T;
  const raw = (await bytes(slug, path, timeout)).toString("utf8").trim();
  const parsed = JSON.parse(
    path === "/data.js"
      ? raw.replace(/^window\.SAD_DATA\s*=\s*/, "").replace(/;$/, "")
      : path === "/"
        ? (raw.match(
            /<script id="data" type="application\/json">([\s\S]*?)<\/script>/
          )?.[1] ?? "")
        : raw
  );
  if (cache && raw.length < 4000000 && cache.size < 6) cache.set(key, parsed);
  return parsed;
}
const scope = (p: Plan, column: number) =>
  p.filters.filter((f) => f.column === column).map((f) => fold(f.value));
const matches = (label: string, terms: string[]) =>
  !terms.length ||
  terms.some((t) => (" " + fold(label) + " ").includes(" " + t + " "));
const period = (p: Plan, date: string) =>
  (!p.from || date >= p.from) && (!p.to || date <= p.to + "\uffff");
function needPeriod(p: Plan) {
  if (!p.from || !p.to)
    throw new SourceScope(
      "Indica o ano ou o intervalo a consultar nesta base histórica."
    );
}
function budget(n: number, max: number) {
  if (n > max)
    throw new SourceScope(
      "A consulta abrange demasiadas partições. Indica um período ou uma entidade mais precisa; não foi calculado um resultado parcial."
    );
}
function table(
  project: string,
  id: string,
  title: string,
  columns: Column[],
  terms: string,
  ops: Op[],
  read: Adapter["read"],
  additive?: number[]
): Adapter {
  return {
    entry: {
      project,
      id,
      title,
      kind: "table",
      columns,
      terms,
      live: "federado",
      allowed: ops,
      additive,
    },
    read,
  };
}
const baseOps: Op[] = [
  "ultimo",
  "minimo",
  "maximo",
  "comparar",
  "diferenca",
  "contar",
  "listar",
];
const recordOps: Op[] = ["ultimo", "contar", "listar"];
const sumOps: Op[] = [...baseOps, "somar"];
const priorityNames = [
  ["vermelho", "Vermelha"],
  ["laranja", "Laranja"],
  ["amarelo", "Amarela"],
  ["verde", "Verde"],
  ["azul", "Azul"],
  ["branco", "Branca"],
  ["sem_triagem", "Sem triagem"],
];
const adapters: Adapter[] = [
  table(
    "saude-as-claras", "cobertura-anual", "Declarações recolhidas no Saúde às Claras por ano da listagem",
    [col("Ano", "date"), col("Contribuições recolhidas", "number", "declarações"), col("Aceitações recolhidas", "number", "declarações")],
    "INFARMED saúde às claras cobertura anual contribuições aceitações medicamentos dispositivos médicos",
    ["ultimo", "listar"],
    async () => {
      const slug = "saude-as-claras";
      const path = "/data/arquivo.json";
      const { coverage } = await json<{ coverage: { year: number; contrib: number; accept: number }[] }>(slug, path);
      assert(Array.isArray(coverage) && coverage.length > 0);
      const years = new Set<number>();
      const rows = coverage.map(({ year, contrib, accept }): Cell[] => {
        assert(Number.isInteger(year) && year >= 2013 && !years.has(year));
        assert(Number.isSafeInteger(contrib) && contrib >= 0 && Number.isSafeInteger(accept) && accept >= 0);
        years.add(year);
        return [String(year), contrib, accept];
      });
      return {
        rows,
        source: origin(slug) + path,
        note: "Cobertura parcial. Os números contam declarações recolhidas por ano da listagem. Um zero indica que o arquivo não recolheu declarações dessa lista.",
      };
    }
  ),
  table(
    pharmacovigilanceSlug, "directorio", "Directório de medicamentos e substâncias activas",
    [col("Designação"), col("Tipo de entrada"), col("Designação na EMA"), col("Ficha", "link")],
    "medicamento substância activa fármaco EudraVigilance EMA", ["contar", "listar"],
    async () => ({
      rows: directoryRows(await json<MedicineDirectory>(pharmacovigilanceSlug, medicineDirectoryPath)),
      source: origin(pharmacovigilanceSlug) + medicineDirectoryPath,
      note: "Cada linha corresponde a uma entrada do directório da EMA. O tipo distingue medicamentos de substâncias activas e associações.",
    })
  ),
  table(
    pharmacovigilanceSlug, "infarmed-anual", "Notificações recebidas pelo Sistema Nacional de Farmacovigilância",
    [col("Ano", "date"), col("Notificações recebidas", "number", "notificações"), col("Relatório do Infarmed", "link")],
    "Infarmed Portugal notificações suspeitas reacções adversas série anual", baseOps,
    async () => ({
      rows: infarmedRows(await json<InfarmedSeries>(pharmacovigilanceSlug, reportSeriesPath)),
      source: origin(pharmacovigilanceSlug) + reportSeriesPath,
      note: "O total anual conta as notificações recebidas pelo sistema português. A validação pelo Infarmed pode reunir várias notificações num único caso.",
    })
  ),
  ...purchases(bytes, origin),
  ...archives({ json, bytes, origin }),
  ...documents(json, origin),
  table(
    "observatorio-das-urgencias",
    "dias-reportados",
    "Episódios, abandonos e permanências de seis ou mais horas por dia e registo de serviço",
    [
      col("Hospital"),
      col("Dia", "date"),
      col("Episódios", "number", "episódios"),
      col("Abandonos", "number", "episódios"),
      col("Permanências de seis ou mais horas", "number", "episódios"),
      col("Pólo e serviço"),
      col("Tipologia"),
      col("Serviço"),
      col("Entidade"),
      col("Espera até à triagem", "number", "min"),
      col("Espera até à observação", "number", "min"),
      col("Permanência", "number", "min"),
      col("Internamentos", "number", "episódios"),
      ...priorityNames.flatMap(([k, name]) => [
        col(name, "number", "episódios"),
        ...(k === "sem_triagem"
          ? []
          : [col("Espera · " + name, "number", "min")]),
        col("Permanência · " + name, "number", "min"),
      ]),
      ...priorityNames.flatMap(([, name]) => [
        col("Internamentos · " + name, "number", "episódios"),
        col("Abandonos · " + name, "number", "episódios"),
      ]),
    ],
    "SNS hospitais urgência episódios abandonos permanências seis horas histórico diário",
    ["listar", "contar", "maximo", "minimo", "somar", "ultimo"],
    async (p) => {
      const slug = "observatorio-das-urgencias";
      if (!p.window) needPeriod(p);
      const ed = await json<{ version: string }>(slug, "/data/current.json");
      assert(/^[a-f0-9]{20}$/.test(ed.version));
      const dir = "/data/v/" + ed.version + "/";
      const core = await json<{
        columns: string[];
        months: string[];
        hospitals: { id: string; name: string }[];
        poles: Record<string, string>;
        services: Record<string, string[]>;
      }>(slug, dir + "core.json");
      const ids = ["episodios", "abandonos", "permanencia_6h"].map((k) =>
        core.columns.indexOf(k)
      );
      assert(
        ids.every((i) => i >= 0) &&
          core.months.every((m) => /^\d{4}-\d{2}$/.test(m))
      );
      const months = portion(
        p,
        core.months.filter(
          (m) =>
            (!p.from || m >= p.from.slice(0, 7)) &&
            (!p.to || m <= p.to.slice(0, 7) + "\uffff")
        ),
        4
      );
      budget(months.length, 12);
      if (!months.length)
        throw new SourceScope(
          "A edição das urgências não lista meses nesse intervalo."
        );
      const chunks = await Promise.all(
        months.map((m) => json<Cell[][]>(slug, dir + "daily/" + m + ".json"))
      );
      const names = new Map(core.hospitals.map((h) => [String(h.id), h.name]));
      const rows = chunks
        .flat()
        .filter((r) => typeof r[0] === "string" && period(p, r[0]))
        .map((r): Cell[] => {
          const key = r.slice(1, 4).join("~"),
            name = names.get(String(core.poles[String(r[1])]));
          if (!name) throw Error("Unknown emergency department");
          return [
            name,
            r[0],
            ...ids.map((j) => number(r[j])),
            key,
            core.services[key]?.[0] ?? null,
            core.services[key]?.[1] ?? null,
            core.services[key]?.[2] ?? null,
            ...[
              "admissao_triagem_min",
              "espera_min",
              "permanencia_min",
              "internamentos",
            ].map((k) => number(r[core.columns.indexOf(k)])),
            ...priorityNames.flatMap(([k]) => {
              const total = number(r[core.columns.indexOf(k)]);
              return [
                total,
                ...(k === "sem_triagem"
                  ? ["permanencia_"]
                  : ["espera_", "permanencia_"]
                ).map((kind) =>
                  total != null && total > 0
                    ? number(r[core.columns.indexOf(kind + k + "_min")])
                    : null
                ),
              ];
            }),
            ...priorityNames.flatMap(([k]) =>
              ["internamentos_", "abandonos_"].map((prefix) =>
                number(r[core.columns.indexOf(prefix + k)])
              )
            ),
          ];
        });
      return {
        rows,
        source: origin(slug) + dir + "core.json",
        note: "Um registo por serviço e dia. Um hospital pode ter vários serviços. Os tempos por prioridade só aparecem com episódios dessa cor e observação publicada.",
      };
    },
    [2, 3, 4]
  ),
  table(
    "atlas-do-futebol",
    "jogos-historicos",
    "Jogos e resultados por competição, época e clubes",
    [
      col("Jogo"),
      col("Data", "date"),
      col("Competição"),
      col("Época"),
      col("Equipa da casa"),
      col("Equipa visitante"),
      col("Golos da casa", "number", "golos"),
      col("Golos do visitante", "number", "golos"),
      col("Total de golos", "number", "golos"),
      col("Diferença de golos", "number", "golos"),
      col("Fonte", "link"),
    ],
    "futebol Benfica Sporting Porto clubes campeonato liga taça selecções resultados partidas golos época histórico",
    sumOps,
    async (p) => {
      const slug = "atlas-do-futebol",
        c = await json<{
          comps: { id: string; n: string; y: [string, number][] }[];
        }>(slug, "/data/catalogo.pack");
      const comps = c.comps.filter((x) => matches(x.n, scope(p, 2)));
      const selected = portion(
        p,
        comps.flatMap((x) =>
          x.y
            .filter(
              ([s]) =>
                matches(s, scope(p, 3)) &&
                (!p.from ||
                  Number(s.slice(0, 4)) + 1 >= Number(p.from.slice(0, 4))) &&
                (!p.to || Number(s.slice(0, 4)) <= Number(p.to.slice(0, 4)))
            )
            .map(([season, part]) => ({ x, season, part }))
        ),
        8
      );
      budget(selected.length, 24);
      if (!selected.length)
        throw new SourceScope(
          "Não encontrei a competição e época pedidas no catálogo do futebol."
        );
      const jobs = new Map<string, typeof selected>();
      for (const v of selected) {
        assert(/^[a-f0-9]{14}$/.test(v.x.id) && Number.isSafeInteger(v.part));
        const key = v.x.id + "-" + v.part;
        (jobs.get(key) ?? (jobs.set(key, []), jobs.get(key)!)).push(v);
      }
      const rows: Cell[][] = [];
      await Promise.all(
        Array.from(jobs, async ([key, items]) => {
          const file = await json<
            Record<string, { t: string[]; m: number[][]; url: string }>
          >(slug, "/data/e/" + key + ".pack");
          for (const { x, season } of items) {
            const d = file[season];
            assert(d && Array.isArray(d.m) && Array.isArray(d.t));
            for (const r of d.m) {
              const [t, h, a, g1, g2] = r;
              const final =
                Number.isInteger(g1) &&
                Number.isInteger(g2) &&
                g1 >= 0 &&
                g2 >= 0;
              if (!final && !p.window) continue;
              const day =
                t == null
                  ? null
                  : String(t).replace(/^(\d{4})(\d{2})(\d{2})$/, "$1-$2-$3");
              assert(
                (day === null || /^\d{4}-\d{2}-\d{2}$/.test(day)) &&
                  typeof d.t[h] === "string" &&
                  typeof d.t[a] === "string"
              );
              if (day == null ? !!p.window && !p.from && !p.to : period(p, day))
                rows.push([
                  d.t[h] + (final ? " " + g1 + "–" + g2 + " " : " – ") + d.t[a],
                  day,
                  x.n,
                  season,
                  d.t[h],
                  d.t[a],
                  final ? g1 : null,
                  final ? g2 : null,
                  final ? g1 + g2 : null,
                  final ? Math.abs(g1 - g2) : null,
                  typeof d.url === "string" && d.url.startsWith("https://")
                    ? d.url
                    : null,
                ]);
            }
          }
        })
      );
      if (p.window)
        rows.sort(
          (a, b) =>
            String(a[1]).localeCompare(String(b[1])) ||
            String(a).localeCompare(String(b))
        );
      return {
        rows,
        source: origin(slug) + "/data/catalogo.pack",
        note: p.window
          ? "Jogos por competição e época. Datas e resultados em falta permanecem em branco. Um filtro por ano civil só inclui jogos datados."
          : "Jogos com resultado publicado nas competições e épocas seleccionadas. Não inclui jogos sem resultado.",
      };
    },
    [8]
  ),
  table(
    "escolas-em-contexto",
    "resultados-escolas",
    "Resultados observados por escola, ciclo e ano",
    [
      col("Escola"),
      col("Ano", "date"),
      col("Concelho"),
      col("Natureza"),
      col("Ciclo"),
      col("Alunos", "number", "alunos"),
      col("Taxa observada", "number", "%"),
    ],
    "escolas ensino conclusão escolar resultados alunos taxas retenção percurso",
    baseOps,
    async (p) => {
      const slug = "escolas-em-contexto";
      const d = await json<{
        escolas: Record<string, [string, string, string, unknown]>;
      }>(slug, "/data/catalogo.json");
      const keys = ["1c", "2c", "3c", "prof", "ch"];
      const cycles = keys.filter((k) => matches(k, scope(p, 4)));
      const rows: Cell[][] = [];
      for (const k of cycles) {
        const r = await json<
          Record<string, Record<string, { n: number; o: number | null }>>
        >(slug, "/data/escolas-" + k + ".json");
        for (const [id, ys] of Object.entries(r)) {
          const school = d.escolas[id];
          if (!school) throw Error("School identifier missing");
          for (const [y, v] of Object.entries(ys))
            if (period(p, y) && v.n >= 30)
              rows.push([
                school[0],
                y,
                school[1],
                school[2],
                k,
                number(v.n),
                number(v.o),
              ]);
        }
      }
      return {
        rows,
        source: origin(slug) + "/data/catalogo.json",
        note: "Taxas observadas das escolas com pelo menos 30 alunos; não equivalem a médias nacionais ponderadas nem permitem inferir nacionalidade.",
      };
    }
  ),
  table(
    "atlas-dos-cursos-superiores",
    "percurso-anual",
    "Oferta de cursos superiores por instituição e ano",
    [
      col("Curso"),
      col("Ano", "date"),
      col("Instituição"),
      col("Unidade orgânica"),
      col("Regime"),
      col("Ensino"),
      col("Local"),
      col("Área"),
    ],
    "universidades politécnicos licenciaturas cursos superior oferta ensino",
    recordOps,
    async (p) => {
      const slug = "atlas-dos-cursos-superiores";
      if (p.window) {
        const index = await json<{ percurso: Record<string, unknown> }>(
          slug,
          "/dados/indice.json"
        );
        const [year] = portion(
          p,
          Object.keys(index.percurso).filter(
            (y) => /^\d{4}$/.test(y) && period(p, y)
          ),
          1
        );
        p.window.label = year;
        p = { ...p, from: year, to: year };
      }
      needPeriod(p);
      const a = Number(p.from.slice(0, 4)),
        b = Number(p.to.slice(0, 4));
      budget(b - a + 1, 8);
      const rows: Cell[][] = [];
      for (let y = a; y <= b; y++) {
        const d = await json<{ rows: string[][] }>(
          slug,
          "/dados/percurso/" + y + ".json"
        );
        assert(Array.isArray(d.rows));
        for (const r of d.rows) {
          assert(Array.isArray(r) && r.length >= 9);
          rows.push([
            str(r[3]),
            String(y),
            str(r[5]),
            str(r[2]),
            str(r[6]),
            str(r[7]),
            str(r[8]),
            str(r[16]),
          ]);
        }
      }
      return {
        rows,
        source: origin(slug) + "/dados/indice.json",
        note: "Oferta constante dos ficheiros anuais de percurso solicitados. Não equivale ao número de alunos.",
      };
    }
  ),
  table(
    "caderno-parlamentar",
    "actividade-directa",
    "Actividade registada por deputado na edição actual",
    [
      col("Deputado"),
      col("Grupo parlamentar"),
      col("Círculo"),
      col("Intervenções", "number"),
      col("Iniciativas", "number"),
      col("Perguntas", "number"),
      col("Deslocações", "number"),
    ],
    "deputados parlamento Assembleia República grupos intervenção iniciativas perguntas deslocações",
    baseOps,
    async () => {
      const slug = "caderno-parlamentar";
      const d = await json<{
        deputies: {
          name: string;
          party: string;
          district: string;
          activityCounts: Record<string, number>;
        }[];
        idp: { edition: { start: string; end: string } };
      }>(slug, "/data/index.json");
      assert(Array.isArray(d.deputies) && d.idp?.edition);
      return {
        rows: d.deputies.map((r) => [
          r.name,
          r.party,
          r.district,
          ...["interventions", "initiatives", "questions", "travel"].map((k) =>
            number(r.activityCounts[k])
          ),
        ]),
        source: origin(slug) + "/data/index.json",
        note:
          "Contagens da edição " +
          d.idp.edition.start +
          " a " +
          d.idp.edition.end +
          "; não são séries anuais.",
      };
    }
  ),
  table(
    "caderno-parlamentar",
    "perguntas-directas",
    "Perguntas parlamentares apresentadas no arquivo publicado",
    [col("Referência"), col("Data", "date"), col("Autores")],
    "deputados Assembleia República perguntas parlamentares",
    recordOps,
    async () => {
      const slug = "caderno-parlamentar";
      const d = await json<{ names: Record<string, string> }>(
        slug,
        "/data/index.json"
      );
      const events = await json<
        { ref: string; date: string; members?: number[] }[]
      >(slug, "/data/idp/actos-questions.json");
      assert(Array.isArray(events));
      return {
        rows: events.map((r) => [
          r.ref,
          r.date,
          (r.members ?? [])
            .map((k) => d.names[String(k)] ?? String(k))
            .join(" · "),
        ]),
        source: origin(slug) + "/data/idp/actos-questions.json",
      };
    }
  ),
  table(
    "atlas-da-seguranca",
    "criminalidade-nacional",
    "Crimes e participações por tipo e ano nas séries nacionais",
    [
      col("Tipo de crime"),
      col("Ano", "date"),
      col("Participações", "number", "participações"),
    ],
    "crimes criminalidade RASI segurança homicídios furtos roubos violência",
    baseOps,
    async () => {
      const slug = "atlas-da-seguranca";
      const d = await json<{
        labels: string[][];
        s: [number[], [number, number][]][];
      }>(slug, "/dados/rasi-tipos.json");
      assert(Array.isArray(d.s) && Array.isArray(d.labels));
      const rows: Cell[][] = [];
      for (const [ids, values] of d.s) {
        if (
          ids.length !== 3 ||
          d.labels[1][ids[1]] !== "Portugal" ||
          d.labels[2][ids[2]] !== "participações" ||
          !d.labels[0][ids[0]]
        )
          throw Error("Undocumented crime dimensions");
        for (const [y, n] of values)
          rows.push([d.labels[0][ids[0]], String(y), number(n)]);
      }
      return {
        rows,
        source: origin(slug) + "/dados/rasi-tipos.json",
        note: "Séries nacionais por tipo de crime. Não somar categorias sobrepostas nem substituir dados por concelho.",
      };
    }
  ),
  table(
    "atlas-imigracao",
    "contribuintes-directos",
    "Contribuintes estrangeiros para a Segurança Social por grupo e mês",
    [
      col("Grupo"),
      col("Mês", "date"),
      col("Contribuintes", "number", "pessoas"),
    ],
    "estrangeiros imigrantes imigração Segurança Social contribuintes trabalho nacionalidade",
    baseOps,
    async () => {
      const slug = "atlas-imigracao";
      const { monthly: m } = await socialBook<{
        monthly: {
          periods: string[];
          tables: { id: string; rows: { key: string[]; values: number[] }[] }[];
        };
      }>(json);
      const q = m.tables.find((x) => x.id === "Q1");
      assert(q && Array.isArray(m.periods));
      const rows: Cell[][] = [];
      for (const r of q!.rows) {
        assert(r.values.length === m.periods.length);
        for (let i = 0; i < r.values.length; i++)
          rows.push([r.key.join(" · "), m.periods[i], number(r.values[i])]);
      }
      return {
        rows,
        source: origin(slug) + "/dados/seguranca-social.json",
        note: "Quadro Q1 da edição pública; não somar grupos ou meses de contribuintes.",
      };
    }
  ),
  table(
    "mapa-das-emissoes-industriais",
    "emissoes-registos",
    "Emissões industriais declaradas por instalação, poluente, meio e ano",
    [
      col("Instalação"),
      col("Ano", "date"),
      col("Poluente"),
      col("Meio"),
      col("Quantidade", "number", "kg"),
      col("Concelho"),
      col("Distrito"),
      col("Sector"),
      col("Código"),
    ],
    "emissões indústria poluição poluentes CO2 dióxido carbono ar água solo águas residuais",
    sumOps,
    async () => {
      const slug = "mapa-das-emissoes-industriais";
      const d = await json<{
        facilities: {
          name: string;
          id: string;
          sector: string;
          locations: Record<string, { municipality: string; district: string }>;
        }[];
        pollutants: { name: string; id: number }[];
        records: number[][];
      }>(slug, "/data/atlas.json");
      const media = ["ar", "água", "solo", "águas residuais"];
      assert(Array.isArray(d.records) && Array.isArray(d.pollutants));
      const rows = d.records.map(([facility, y, i, m, v]): Cell[] => {
        assert(d.pollutants[i] && media[m]);
        const f = d.facilities[facility],
          loc = f.locations?.[String(y)];
        return [
          f.name,
          String(y),
          d.pollutants[i].name,
          media[m],
          number(v),
          loc?.municipality ?? null,
          loc?.district ?? null,
          f.sector,
          f.id,
        ];
      });
      return {
        rows,
        source: origin(slug) + "/data/atlas.json",
        note: "Localização no ano da declaração. Somar apenas um poluente e um meio de emissão.",
      };
    },
    [4]
  ),
  table(
    "transparencia-dos-media",
    "orgaos-directos",
    "Entidades e serviços do Portal da Transparência dos Media",
    [col("Nome"), col("Classe"), col("Ficha", "link")],
    "jornais televisão rádio imprensa órgãos proprietários transparência",
    recordOps,
    async () => {
      const slug = "transparencia-dos-media";
      const d = await json<{
        itens: { nome: string; classe: string; url?: string }[];
      }>(slug, "/dados/pesquisa-global.json");
      assert(Array.isArray(d.itens));
      return {
        rows: d.itens.map((r) => [
          r.nome,
          r.classe,
          r.url?.startsWith("https://") ? r.url : null,
        ]),
        source: origin(slug) + "/dados/pesquisa-global.json",
      };
    }
  ),
  table(
    "sad-em-contas",
    "documentos-directos",
    "Incidências e documentos das sociedades desportivas",
    [
      col("Título"),
      col("Data", "date"),
      col("Clube"),
      col("Detalhe"),
      col("Fonte", "link"),
    ],
    "SAD futebol sociedades desportivas contas documentos",
    recordOps,
    async () => {
      const slug = "sad-em-contas";
      const d = await json<{
        events: {
          title: string;
          date: string;
          club: string;
          detail: string;
          source: string;
        }[];
      }>(slug, "/data.js");
      assert(Array.isArray(d.events));
      return {
        rows: d.events.map((r) => [
          r.title,
          r.date,
          r.club,
          r.detail,
          r.source?.startsWith("https://") ? r.source : null,
        ]),
        source: origin(slug) + "/data.js",
      };
    }
  ),
  table(
    "cinema-portugues-em-contas",
    "estreias-directas",
    "Estreias de filmes portugueses no arquivo actual",
    [col("Filme"), col("Data", "date")],
    "cinema filmes estreias documentário",
    recordOps,
    async () => {
      const slug = "cinema-portugues-em-contas";
      const d = await json<{ films: Cell[][]; dictionary: string[] }>(
        slug,
        "/"
      );
      assert(Array.isArray(d.films) && Array.isArray(d.dictionary));
      return {
        rows: d.films
          .filter((r) => typeof r[5] === "string")
          .map((r) => [
            typeof r[0] === "number" ? str(d.dictionary[r[0]]) : str(r[0]),
            str(r[5]),
          ]),
        source: origin(slug) + "/",
        note: "Filmes com data de estreia publicada. Consulta também as tabelas de bilheteira e apoios ao cinema.",
      };
    }
  ),
  table(
    "beneficios-fiscais-portugal",
    "totais-directos",
    "Benefícios fiscais líquidos e número de beneficiários por ano",
    [
      col("Indicador"),
      col("Ano", "date"),
      col("Benefícios líquidos", "number", "€"),
      col("Beneficiários", "number", "beneficiários"),
    ],
    "benefícios fiscais impostos Autoridade Tributária total anual",
    baseOps,
    async () => {
      const slug = "beneficios-fiscais-portugal";
      const d = await json<{
        stats: Record<string, { net: number; n: number }>;
      }>(slug, "/data/summary.json");
      return {
        rows: Object.entries(d.stats).map(([y, r]) => [
          "Total publicado",
          y,
          number(r.net) == null ? null : r.net / 100,
          number(r.n),
        ]),
        source: origin(slug) + "/data/summary.json",
        note: "Totais publicados; não é a base integral por NIF e benefício.",
      };
    }
  ),
  table(
    "atlas-dos-apoios-publicos",
    "totais-directos",
    "Apoios públicos anuais e montantes registados",
    [
      col("Indicador"),
      col("Ano", "date"),
      col("Montante", "number", "€"),
      col("Registos", "number", "registos"),
    ],
    "apoios públicos subvenções IGF montantes totais",
    baseOps,
    async () => {
      const slug = "atlas-dos-apoios-publicos";
      const d = await json<{ years: { y: number; n: number; v: number }[] }>(
        slug,
        "/data/actual/manifest.json"
      );
      assert(Array.isArray(d.years));
      return {
        rows: d.years.map((r) => [
          "Total publicado",
          String(r.y),
          number(r.v) == null ? null : r.v / 100,
          number(r.n),
        ]),
        source: origin(slug) + "/data/actual/manifest.json",
        note: "Totais da edição. Não substitui os registos por concedente e beneficiário.",
      };
    }
  ),
  table(
    "estado-em-contas",
    "observacoes-directas",
    "Receita, despesa e saldo efectivos da Administração Central e execução acumulada das Administrações Públicas",
    [
      col("Indicador"),
      col("Período", "date"),
      col("Fase"),
      col("Base contabilística"),
      col("Valor", "number", "€"),
    ],
    "orçamento contas estado execução despesa receita saldo administração central administração pública",
    baseOps,
    async () => {
      const slug = "estado-em-contas";
      const m = await json<{ series: string }>(slug, "/data/manifest.json");
      assert(/^series-[a-f0-9]+\.bin$/.test(m.series));
      const d = await json<
        {
          ph: string;
          basis?: string;
          p: string;
          s: string;
          y: number;
          v: number;
        }[]
      >(slug, "/data/" + m.series);
      const titles: Record<string, string> = {
        "ac-receita": "Receita efectiva da Administração Central",
        "ac-despesa": "Despesa efectiva da Administração Central",
        "ac-saldo": "Saldo global da Administração Central",
        "ap-receita": "Receita efectiva das Administrações Públicas",
        "ap-despesa": "Despesa efectiva das Administrações Públicas",
        "ap-saldo": "Saldo global das Administrações Públicas",
      };
      const rows: Cell[][] = [];
      for (const r of d) {
        if (!Object.hasOwn(titles, r.s)) continue;
        if (r.s.startsWith("ac-") && r.ph === "conta" && r.p === "A")
          rows.push([titles[r.s], String(r.y), "Conta", "Anual", number(r.v)]);
        if (
          r.s.startsWith("ap-") &&
          r.ph === "execucao" &&
          r.basis === "acumulado" &&
          /^M(?:0[1-9]|1[0-2])$/.test(r.p)
        )
          rows.push([
            titles[r.s],
            r.y + "-" + r.p.slice(1),
            "Execução",
            "Acumulado",
            number(r.v),
          ]);
      }
      return {
        rows,
        source: origin(slug) + "/data/" + m.series,
        note: "Seis indicadores com semântica documentada; não somar valores acumulados nem misturar fases.",
      };
    }
  ),
  table(
    "portugal-mineiro",
    "camadas-directas",
    "Identificadores de processos nas camadas mineiras",
    [col("Identificador"), col("Camada")],
    "concessões minas mineração DGEG processos camadas",
    recordOps,
    async () => {
      const slug = "portugal-mineiro";
      const d = await json<{ layers: Record<string, number[]> }>(
        slug,
        "/dgeg.json"
      );
      const rows: Cell[][] = [];
      for (const [k, v] of Object.entries(d.layers)) {
        assert(Array.isArray(v));
        for (const id of v) rows.push([String(id), k]);
      }
      return {
        rows,
        source: origin(slug) + "/dgeg.json",
        note: "Identificadores por camada. Um processo pode estar em mais de uma camada; não equivale a uma contagem de processos distintos.",
      };
    }
  ),
  ...educationHealth(json, origin),
];

// Portable public manifest. Future registry projects become discoverable without
// a central code change after exposing this versioned, read-only contract.
type Partition = {
  path: string;
  from?: string;
  to?: string;
  rows?: number;
  sha256?: string;
};
type RemoteSpec = {
  id: string;
  title: string;
  columns: Column[];
  terms?: string;
  note: string;
  operations: Op[];
  partitions: Partition[];
  additive?: number[];
  required?: number[];
};
function validPath(path: unknown): path is string {
  return (
    typeof path === "string" &&
    /^\/(?:data|dados)\/datapolis\/[A-Za-z0-9_/-]+\.(?:json|json\.gz)$/.test(
      path
    ) &&
    !path.includes("//") &&
    !path.includes("..")
  );
}
function validDate(v: unknown) {
  return (
    typeof v === "string" && /^\d{4}(?:-Q[1-4]|-\d{2}(?:-\d{2})?)?$/.test(v)
  );
}
export function parseManifest(slug: string, value: unknown): Adapter[] {
  const v = value as { version?: number; datasets?: RemoteSpec[] };
  if (v?.version !== 1 || !Array.isArray(v.datasets) || v.datasets.length > 200)
    throw Error("Invalid DataPolis manifest");
  const ids = new Set<string>();
  return v.datasets.map((s) => {
    assert(
      s &&
        typeof s.id === "string" &&
        /^[a-z0-9-]{1,60}$/.test(s.id) &&
        !ids.has(s.id)
    );
    ids.add(s.id);
    assert(
      typeof s.title === "string" &&
        s.title.length <= 180 &&
        typeof s.note === "string" &&
        s.note.length <= 1200
    );
    assert(
      Array.isArray(s.columns) &&
        s.columns.length > 0 &&
        s.columns.length <= 24 &&
        s.columns.every(
          (c) =>
            Array.isArray(c) &&
            c.length === 3 &&
            typeof c[0] === "string" &&
            c[0].length <= 120 &&
            ["text", "number", "date", "link"].includes(c[1]) &&
            typeof c[2] === "string" &&
            c[2].length <= 50
        )
    );
    assert(
      Array.isArray(s.operations) &&
        s.operations.length > 0 &&
        s.operations.every((o) => operations.includes(o))
    );
    assert(
      Array.isArray(s.partitions) &&
        s.partitions.length > 0 &&
        s.partitions.length <= 1000 &&
        s.partitions.every(
          (p) =>
            validPath(p.path) &&
            (!p.from || validDate(p.from)) &&
            (!p.to || validDate(p.to))
        )
    );
    assert(
      !s.required ||
        (Array.isArray(s.required) &&
          s.required.every(
            (i) => Number.isInteger(i) && s.columns[i]?.[1] === "text"
          ))
    );
    assert(
      !s.additive ||
        (Array.isArray(s.additive) &&
          s.additive.every(
            (i) => Number.isInteger(i) && s.columns[i]?.[1] === "number"
          ))
    );
    assert(
      new Set(s.partitions.map((p) => p.path)).size === s.partitions.length &&
        s.partitions.every((p) => !p.from || !p.to || p.from <= p.to)
    );
    const id = "publico-" + s.id;
    return table(
      slug,
      id,
      s.title,
      s.columns,
      typeof s.terms === "string" ? s.terms.slice(0, 1000) : "",
      s.operations,
      async (p) => {
        if (
          !p.window &&
          s.required?.some((i) => !p.filters.some((f) => f.column === i))
        )
          throw new SourceScope(
            "Indica a categoria ou entidade necessária para delimitar esta consulta."
          );
        const parts = portion(
          p,
          s.partitions.filter(
            (x) =>
              (!p.from || !x.to || x.to + "\uffff" >= p.from) &&
              (!p.to || !x.from || x.from <= p.to + "\uffff")
          ),
          4
        );
        budget(parts.length, 20);
        const data = await Promise.all(
          parts.map(async (x) => {
            const buf = await bytes(slug, x.path);
            if (
              x.sha256 &&
              createHash("sha256").update(buf).digest("hex") !== x.sha256
            )
              throw Error("Partition digest changed");
            const result: unknown = JSON.parse(buf.toString("utf8"));
            if (
              x.rows != null &&
              (!Array.isArray(result) || x.rows !== result.length)
            )
              throw Error("Incomplete partition");
            return result;
          })
        );
        const rows: Cell[][] = [];
        for (const d of data) {
          if (!Array.isArray(d)) throw Error("Invalid public partition");
          for (const r of d) {
            if (
              !Array.isArray(r) ||
              r.length !== s.columns.length ||
              !r.every(
                (c, i) =>
                  c === null ||
                  (s.columns[i][1] === "number"
                    ? typeof c === "number" && Number.isFinite(c)
                    : typeof c === "string" &&
                      (s.columns[i][1] !== "link" || c.startsWith("https://")))
              )
            )
              throw Error("Invalid public row");
            rows.push(r as Cell[]);
          }
        }
        return {
          rows,
          source: origin(slug) + "/dados/datapolis/manifest.json",
          note: s.note,
        };
      },
      s.additive
    );
  });
}
export const sourceVersions = new Map<string, string>();
let discovered: Adapter[] = [];
let expires = 0;
let discovery: Promise<Adapter[]> | undefined;
async function manifests() {
  if (Date.now() < expires) return discovered;
  if (discovery) return discovery;
  discovery = (async () => {
    const slugs = PROJECTOS.map((p) => p.slug).filter(
      (s) =>
        s !== "corpus" &&
        Object.hasOwn(catalog, s) &&
        !["natal-em-contas", "casos-de-politica"].includes(s)
    );
    const results = await Promise.all(
      slugs.map(async (slug) => {
        try {
          const manifest = await json<{ edition?: string }>(
            slug,
            "/dados/datapolis/manifest.json",
            5500
          );
          const specs = parseManifest(slug, manifest);
          if (
            typeof manifest.edition === "string" &&
            /^[a-f0-9]{64}$/.test(manifest.edition)
          )
            sourceVersions.set(slug, manifest.edition);
          return specs;
        } catch {
          sourceVersions.delete(slug);
          return discovered.filter((a) => a.entry.project === slug);
        }
      })
    );
    discovered = results.flat();
    expires = Date.now() + 15 * 60 * 1000;
    return discovered;
  })().finally(() => {
    discovery = undefined;
  });
  return discovery;
}
export async function withFederatedEntries(c: Catalogue): Promise<Catalogue> {
  const [remote, statistical, economic, demographic, security, immigration] =
    await Promise.all([
      manifests(),
      discoverStatistics(json),
      discoverEconomic(c, json),
      demographicEntries(json),
      discoverSecurity(
        json,
        new Set(
          adapters
            .filter((t) => t.entry.project === "atlas-da-seguranca")
            .map((t) => t.entry.id)
        )
      ),
      migration(json).catch(() => []),
    ]);
  const extra = [...adapters, ...remote, ...immigration]
    .map((a) => a.entry)
    .concat(
      statistical,
      admissionEntries,
      clinicalEntry,
      economic,
      demographic,
      security
    );
  const projects = PROJECTOS.map((p) => ({
    slug: p.slug,
    title: p.title,
    href: projectoHref(p),
  }));
  const keys = new Set(extra.map((e) => e.project + "/" + e.id));
  const current = new Set(projects.map((p) => p.slug));
  return priorityCatalogue({
    ...c,
    projects,
    entries: [
      ...c.entries.filter(
        (e) =>
          current.has(e.project) &&
          !admissionEntry(e) &&
          !keys.has(e.project + "/" + e.id)
      ),
      ...extra.filter((e) => current.has(e.project)),
    ],
  });
}
export async function readFederated(entry: Entry, p: Plan): Promise<Datum> {
  if (
    entry.id === clinicalEntry.id &&
    entry.project === clinicalEntry.project
  ) {
    try {
      return await readClinical(p, json, bytes);
    } catch (error) {
      if (error instanceof HospitalScope) throw new SourceScope(error.message);
      throw error;
    }
  }
  if (admissionEntry(entry)) {
    if (p.filters.length || !entry.allowed?.includes(p.op))
      throw new SourceScope(
        "A série nacional de episódios não permite seleccionar diagnósticos, hospitais ou doentes distintos."
      );
    return readAdmissions(entry, p, json, bytes);
  }
  if (entry.project === "atlas-demografico" && entry.id.startsWith("ine-"))
    return readDemographic(entry, json, !!p.window);
  if (securityEntry(entry))
    return readSecurity(entry, p, json, origin(entry.project));
  if (economicEntry(entry)) return readEconomic(entry, json, !!p.window);
  if (statisticalEntry(entry)) {
    try {
      return await readStatistics(entry, p, json);
    } catch (error) {
      if (error instanceof StatisticalScope)
        throw new SourceScope(error.message);
      throw error;
    }
  }
  const native =
    entry.project === "atlas-imigracao" && entry.id.startsWith("atlas-")
      ? await migration(json)
      : [];
  const a = [...adapters, ...discovered, ...native].find(
    (a) => a.entry.project === entry.project && a.entry.id === entry.id
  );
  if (!a) throw Error("No public adapter");
  if (!a.entry.allowed?.includes(p.op))
    throw new SourceScope(
      "A operação pedida não está documentada para esta tabela."
    );
  if (p.op === "somar" && !a.entry.additive?.includes(p.column))
    throw new SourceScope("Esta medida não tem uma soma documentada.");
  if (
    entry.id === "resultados-escolas" &&
    !["contar", "listar"].includes(p.op) &&
    scope(p, 4).length !== 1
  )
    throw new SourceScope(
      "Indica um único ciclo de ensino para comparar resultados."
    );
  if (
    entry.id === "emissoes-registos" &&
    !["contar", "listar"].includes(p.op) &&
    [2, 3].some((i) => scope(p, i).length !== 1)
  )
    throw new SourceScope(
      "Indica um poluente e um meio de emissão para comparar quantidades da mesma natureza."
    );
  if (
    entry.id === "observacoes-directas" &&
    !["contar", "listar"].includes(p.op) &&
    scope(p, 0).length !== 1
  )
    throw new SourceScope("Indica o indicador orçamental a comparar.");
  const data = await a.read(p).catch((error) => {
    if (error instanceof ArchiveScope) throw new SourceScope(error.message);
    throw error;
  });
  return {
    ...a.entry,
    ...data,
    note: data.note ?? "Registos publicados consultados directamente.",
  };
}
