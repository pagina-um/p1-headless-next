import { createHash } from "node:crypto";
import { z } from "zod";
import { completeDailyPeriod } from "./live";
import { SourceScope } from "./federados";
import { getCatalogue, getDatum } from "./dados";
import {
  fold,
  num,
  operations,
  showDate,
  value,
  type Cell,
  type Column,
  type Datum,
  type Plan,
  type Proof,
} from "./modelo";

const date = z.string().regex(/^(?:\d{4}(?:-Q[1-4]|-\d\d(?:-\d\d)?)?)?$/);
export const planSchema = z.object({
  project: z.string().min(1).max(85),
  id: z.string().min(1).max(100),
  otherProject: z.string().max(85),
  other: z.string().max(100),
  op: z.enum(operations),
  column: z.number().int().min(-1).max(63),
  subjectColumn: z.number().int().min(-1).max(63).optional(),
  from: date,
  to: date,
  filters: z
    .array(
      z.object({
        column: z.number().int().min(0).max(63),
        value: z.string().trim().min(1).max(100),
      })
    )
    .max(5),
});
export class Clarify extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Clarify";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
const insufficient = (s: string): never => {
  throw new Clarify(s);
};
const finite = (v: Cell | undefined): v is number =>
  typeof v === "number" && Number.isFinite(v);
function ranged(t: string, p: Plan) {
  return (!p.from || t >= p.from) && (!p.to || t <= p.to + "\uffff");
}
function observed(d: Datum, p: Plan) {
  return d.rows
    .filter(
      (r): r is [string, number] =>
        typeof r[0] === "string" && finite(r[1]) && ranged(r[0], p)
    )
    .sort((a, b) => a[0].localeCompare(b[0]));
}
function periodOf(ts: string[]) {
  const a = ts[0],
    b = ts.at(-1);
  return a && b
    ? a === b
      ? showDate(a)
      : showDate(a) + " a " + showDate(b)
    : "";
}
function nearestLabel(ts: string[]) {
  return (
    ts.slice(0, 3).join(", ") +
    (ts.length > 3 ? " e outros " + (ts.length - 3) : "")
  );
}
function selectedPeriod(p: Plan) {
  return p.from && p.to
    ? periodOf([p.from, p.to])
    : p.from
      ? "A partir de " + showDate(p.from)
      : p.to
        ? "Até " + showDate(p.to)
        : "";
}
function givenEndpoints(p: Plan, first: string, last: string) {
  return (
    (!p.from || first.startsWith(p.from)) && (!p.to || last.startsWith(p.to))
  );
}
export function compatibleSeries(
  a: { id: string; project: string },
  b: { id: string; project: string }
) {
  // Only an identical source series can cross projects without a reviewed crosswalk.
  return (
    (a.project === "memoria-economica-portugal" &&
      b.project === "memoria-estatistica-portugal" &&
      /^bp-\d+$/.test(a.id) &&
      b.id.endsWith("-slep-" + a.id.slice(3))) ||
    (b.project === "memoria-economica-portugal" &&
      a.project === "memoria-estatistica-portugal" &&
      /^bp-\d+$/.test(b.id) &&
      a.id.endsWith("-slep-" + b.id.slice(3)))
  );
}
function requireComparable(a: Datum, b: Datum) {
  const comparable = (u: string) =>
    /^(%|percentagem)$/i.test(u) ? "%" : u === "€" ? "€" : fold(u);
  if (!a.unit || !b.unit || comparable(a.unit) !== comparable(b.unit))
    insufficient(
      "As séries usam unidades diferentes. Indica dois indicadores com a mesma unidade para uma comparação directa."
    );
}
type Result = Pick<
  Proof,
  "sentence" | "columns" | "rows" | "points" | "unit" | "highlight" | "period"
>;
async function timeSeries(d: Datum, p: Plan, other?: Datum): Promise<Result> {
  const pts = observed(d, p);
  if (!pts.length)
    insufficient(
      "Não encontrei observações no período pedido na série consultada. A fonte original poderá ter outros quadros ou períodos."
    );
  const first = pts[0],
    last = pts[pts.length - 1],
    unit = d.unit ?? "",
    period = periodOf([first[0], last[0]]);
  const columns: Column[] = [
    ["Período", "date", ""],
    [d.title, "number", unit],
  ];
  const base = {
    columns,
    rows: pts as Cell[][],
    points: pts,
    unit,
    period,
    highlight: [] as string[],
  };
  const label = d.id === "bp-12518303" ? "Variação anual do PIB real" : d.title;
  const shown = (n: number) =>
    ["bp-12518303", "bp-12710856"].includes(d.id)
      ? n.toLocaleString("pt-PT", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        }) + "%"
      : value(n, unit);
  if (other) {
    requireComparable(d, other);
    const second = new Map(observed(other, p)),
      common = pts.filter(([t]) => second.has(t));
    if (!common.length)
      return insufficient("As séries não têm observações num período comum.");
    const [t, n] = common[common.length - 1];
    const m = second.get(t)!;
    return {
      ...base,
      columns: [...columns, [other.title, "number", unit]],
      rows: common.map(([t, v]) => [t, v, second.get(t)!]),
      points: [],
      highlight: [t],
      period: periodOf([common[0][0], t]),
      sentence: `Em ${showDate(t)}, ${label}: ${value(n, unit)}. ${other.title}: ${value(m, unit)}.`,
    };
  }
  if (p.op === "minimo" || p.op === "maximo") {
    if (d.live === "mortalidade" && !completeDailyPeriod(pts, p.from, p.to))
      insufficient(
        "A série consultada não tem valores para todos os dias do período pedido. Não é possível apurar o extremo de todo esse período com rigor."
      );
    let n = first[1];
    for (const row of pts)
      n = p.op === "minimo" ? Math.min(n, row[1]) : Math.max(n, row[1]);
    const dates = pts.filter((r) => r[1] === n).map((r) => r[0]);
    const what = p.op === "minimo" ? "mínimo" : "máximo";
    return {
      ...base,
      highlight: dates,
      sentence: `${d.live === "mortalidade" ? "O número diário de óbitos em Portugal" : label} atingiu o ${what} de ${shown(n)} em ${nearestLabel(dates.map(showDate))}, no período de ${period}.`,
    };
  }
  if (p.op === "comparar" || p.op === "diferenca") {
    if (pts.length < 2 || !givenEndpoints(p, first[0], last[0]))
      insufficient(
        "Falta uma observação num dos extremos pedidos. Indica dois períodos com valores publicados."
      );
    const diff = last[1] - first[1],
      percent = /^(%|percentag)/i.test(unit);
    return {
      ...base,
      highlight: [first[0], last[0]],
      sentence: `${label} passou de ${value(first[1], unit)} em ${showDate(first[0])} para ${value(last[1], unit)} em ${showDate(last[0])}. A diferença foi de ${diff > 0 ? "+" : ""}${value(diff, percent ? "pontos percentuais" : unit)}.`,
    };
  }
  if (p.op === "contar")
    return {
      ...base,
      sentence: `A série «${label}» reúne ${num(pts.length)} observações entre ${showDate(first[0])} e ${showDate(last[0])}.`,
    };
  if (p.op === "somar" && d.id === "episodios-anuais-directos") {
    if (
      !givenEndpoints(p, first[0], last[0]) ||
      pts.length !== Number(last[0]) - Number(first[0]) + 1
    )
      insufficient("O intervalo não está coberto por todos os anos do Atlas.");
    return {
      ...base,
      sentence:
        "O Atlas registou " +
        num(pts.reduce((n, r) => n + r[1], 0)) +
        " episódios de internamento de " +
        first[0] +
        " a " +
        last[0] +
        ". A mesma pessoa pode ter mais de um episódio.",
    };
  }
  if (p.op === "somar" && d.live === "mortalidade") {
    if (!completeDailyPeriod(pts, p.from, p.to))
      insufficient(
        "Faltam valores diários no período pedido. Não é possível apurar o total com rigor."
      );
    const total = pts.reduce((sum, [, n]) => sum + n, 0);
    return {
      ...base,
      sentence: `${label}: ${value(total, unit)}, entre ${showDate(first[0])} e ${showDate(last[0])}.`,
    };
  }
  if (p.op === "somar")
    insufficient(
      "Esta série não estabelece que os valores dos vários períodos possam ser somados. Podes pedir a evolução ou os valores publicados."
    );
  if (p.op === "listar")
    return {
      ...base,
      sentence: `${label} tem ${num(pts.length)} observações no período de ${period}. O último valor foi ${value(last[1], unit)}.`,
    };
  if (p.from && p.from === p.to && pts.length > 1)
    insufficient(
      "Há várias observações nesse período. Indica um mês ou pede a evolução da série."
    );
  return {
    ...base,
    highlight: [last[0]],
    sentence: `Em ${showDate(last[0])}, ${label}: ${shown(last[1])}.`,
  };
}
function table(d: Datum, p: Plan): Result {
  const cols = d.columns ?? [],
    ixDate = cols.findIndex((c) => c[1] === "date");
  if ((p.from || p.to) && ixDate < 0)
    insufficient(
      "Este quadro apresenta uma edição conjunta. Não permite isolar o período pedido."
    );
  let rows = d.rows.filter(
    (r) =>
      ixDate < 0 ||
      (!p.from && !p.to) ||
      (r[ixDate] != null && ranged(String(r[ixDate]), p))
  );
  const grouped = new Map<number, string[]>();
  for (const f of p.filters) {
    if (cols[f.column]?.[1] !== "text")
      insufficient("O filtro pedido não existe neste quadro.");
    const terms = grouped.get(f.column) ?? [];
    terms.push(fold(f.value));
    grouped.set(f.column, terms);
  }
  for (const [column, terms] of Array.from(grouped)) {
    const labels = new Map(rows.map((r) => [r, fold(String(r[column] ?? ""))]));
    const exactOnly =
      (p.project === "atlas-da-mortalidade" &&
        d.id.startsWith("sico-") &&
        column === 0) ||
      (p.project === "atlas-da-seguranca" &&
        d.id.startsWith("municipios-") &&
        [0, 2, 3].includes(column)) ||
      (d.dynamic === "demografia" && column === 0) ||
      (p.project === "atlas-imigracao" &&
        column === 0 &&
        (d.id === "contribuintes-directos" ||
          d.id.startsWith("atlas-territorio-") ||
          d.id.startsWith("atlas-pais-") ||
          d.id === "atlas-nacionalidades-concelhos"));
    const selected = new Set<Cell[]>();
    for (const term of terms) {
      const exact = rows.filter((r) => labels.get(r) === term);
      const found =
        exact.length || exactOnly
          ? exact
          : rows.filter((r) =>
              (" " + labels.get(r) + " ").includes(" " + term + " ")
            );
      if (!found.length)
        insufficient(
          "Não encontrei registos para todas as entidades ou categorias pedidas."
        );
      found.forEach((row) => selected.add(row));
    }
    rows = rows.filter((row) => selected.has(row));
  }
  if (!rows.length)
    insufficient(
      "Não encontrei registos deste indicador com os filtros pedidos. Tenta outro nome ou período."
    );
  if (
    d.live === "associacoes" &&
    !["listar", "contar"].includes(p.op) &&
    new Set(rows.map((r) => r[2])).size !== 1
  )
    insufficient(
      "Indica um único indicador financeiro para comparar valores das associações."
    );
  if (d.live === "associacoes" && p.op === "somar")
    insufficient(
      "A soma dos valores das associações pode misturar exercícios ou rubricas contabilísticas. Indica uma comparação ou um valor específico."
    );
  if (!["listar", "contar"].includes(p.op)) {
    if (
      p.project === "atlas-da-seguranca" &&
      cols[2]?.[0] === "Categoria" &&
      new Set(rows.map((r) => JSON.stringify([r[2], r[3]]))).size > 1
    )
      insufficient(
        "Indica a mesma categoria e o mesmo nível territorial para comparar valores."
      );
    if (
      d.id === "acesso-fases" &&
      new Set(rows.map((r) => JSON.stringify([r[2], r[18], r[19]]))).size > 1
    )
      insufficient(
        "Selecciona uma fase do concurso com o mesmo âmbito da nota e das vagas."
      );
    const groupColumns =
      d.id === "series-orcamentais"
        ? [2, 3, 4, 5, 6, 7]
        : d.id === "contas-sociedades"
          ? [3]
          : [];
    if (
      groupColumns.length &&
      new Set(rows.map((r) => JSON.stringify(groupColumns.map((i) => r[i]))))
        .size > 1
    )
      insufficient(
        "Selecciona uma única série e o mesmo perímetro contabilístico para comparar estes valores."
      );
  }
  const geo =
    p.project === "atlas-da-seguranca" && d.id.startsWith("municipios-");
  if (
    p.project === "atlas-imigracao" &&
    d.id.startsWith("atlas-") &&
    !["listar", "contar"].includes(p.op)
  ) {
    const category = d.id.startsWith("atlas-pais-")
      ? 4
      : d.id.startsWith("atlas-territorio-") ||
          d.id.startsWith("atlas-remessas-") ||
          d.id === "atlas-nacionalidades-concelhos"
        ? 3
        : d.id === "atlas-nacionalidades-ine"
          ? 4
          : -1;
    if (category >= 0 && new Set(rows.map((r) => r[category])).size > 1)
      insufficient(
        "Selecciona um único nível de agregação ou uma só nacionalidade para comparar estes dados."
      );
  }
  if (
    d.id === "sico-anual-territories" &&
    rows.some((r) => r[3] === "PT") &&
    rows.length > 1 &&
    !["listar", "contar"].includes(p.op) &&
    new Set(rows.map((r) => r[3])).size > 1
  )
    insufficient(
      "Escolhe o total nacional ou um concelho para consultar os óbitos por residência."
    );
  if (
    d.id === "infocursos" &&
    ["comparar", "diferenca"].includes(p.op) &&
    new Set(rows.map((r) => r[4] + "/" + r[5])).size > 1
  )
    insufficient(
      "Indica o código do curso e do estabelecimento para comparar as edições."
    );
  const securitySeries =
    p.project === "atlas-da-seguranca" && d.id.startsWith("atlas-");
  const action = !["listar", "contar"].includes(p.op);
  if (
    securitySeries &&
    action &&
    new Set(rows.map((r) => JSON.stringify(r.slice(3, -2)))).size !== 1
  )
    insufficient(
      "Selecciona uma só unidade de medida e as mesmas categorias antes de comparar os valores."
    );
  if (geo && action && new Set(rows.map((r) => r[2])).size > 1)
    insufficient("Escolhe uma única categoria de crime.");
  const col = p.column,
    metric = cols[col],
    crimeLabel =
      geo && rows[0][2] === "Total"
        ? "Crimes registados"
        : String(rows[0][2] ?? "");
  const label =
    geo && col === 5
      ? d.id.includes("995") || d.id.includes("taxa")
        ? "Taxa de criminalidade · " + crimeLabel
        : d.id.includes("densidade")
          ? "Densidade · " + crimeLabel
          : crimeLabel
      : securitySeries && col === 2
        ? d.title
        : (metric?.[0] ?? d.title);
  const unit = securitySeries
    ? String(rows[0][3] ?? "")
    : geo && metric?.[2] === "n.º"
      ? ""
      : (metric?.[2] ?? "");
  const scope = p.filters.map((f) => f.value).join(", ");
  const period = selectedPeriod(p) || d.note;
  const target = scope ? " para " + scope : "";
  let sentence = "",
    highlight: string[] = [];
  let points: [string, number][] = [];
  // Territory totals and annual observations are different statistical units.
  if (
    d.dynamic === "demografia" &&
    !(p.from || p.to) &&
    ixDate >= 0 &&
    ["ultimo", "maximo", "minimo"].includes(p.op)
  ) {
    const multiplePlaces = new Set(rows.map((r) => r[0])).size > 1;
    if (p.op === "ultimo" || multiplePlaces) {
      const latest = rows.reduce(
        (last, r) => (String(r[ixDate]) > last ? String(r[ixDate]) : last),
        ""
      );
      rows = rows.filter((r) => r[ixDate] === latest);
    }
  }
  if (ixDate >= 0 && (p.op === "listar" || p.op === "ultimo"))
    rows = [...rows].sort((a, b) =>
      String(b[ixDate] ?? "").localeCompare(String(a[ixDate] ?? ""))
    );
  if (
    p.op === "ultimo" &&
    (!metric || metric[1] === "text" || metric[1] === "date")
  ) {
    if (ixDate < 0 && rows.length !== 1)
      insufficient(
        "Indica o registo a consultar ou pede a lista dos resultados."
      );
    const first = rows[0];
    const dated =
      ixDate >= 0 ? rows.filter((r) => r[ixDate] === first[ixDate]) : [first];
    const names = dated.slice(0, 2).map((r) => String(r[0]));
    let text =
      nearestLabel(names) +
      (metric && col > 0 && metric[1] === "text"
        ? " · " + String(first[col] ?? "Sem valor")
        : "");
    if (text.length > 240) text = text.slice(0, 237) + "…";
    sentence =
      (ixDate >= 0 ? showDate(String(first[ixDate])) + " — " : "") + text + ".";
    if (dated.length > 2)
      sentence += " Há " + num(dated.length) + " registos nessa data.";
  } else if (p.op === "contar")
    sentence = `O quadro «${d.title}» contém ${num(rows.length)} ${rows.length === 1 ? "registo" : "registos"}${target}${selectedPeriod(p) ? " (" + selectedPeriod(p) + ")" : ""}.`;
  else if (p.op === "listar") {
    const names = Array.from(
      new Set(rows.slice(0, 3).map((r) => String(r[0])))
    );
    sentence = `${num(rows.length)} ${rows.length === 1 ? "registo encontrado" : "registos encontrados"}${target}. ${names.join(" · ")}${rows.length > 3 ? " (…)" : ""}.`;
    if (
      d.id === "titulares" &&
      new Set(rows.map((r) => r[0])).size === 1 &&
      p.filters.some((f) => f.column === 0)
    ) {
      const listed = (i: number) =>
        Array.from(new Set(rows.map((r) => r[i]).filter(Boolean))).join(", ") ||
        "sem indicação";
      sentence =
        String(rows[0][0]) +
        " · Proprietário(s) " +
        listed(1) +
        " · Editor " +
        listed(2) +
        " · Responsável " +
        listed(3);
    }
  } else {
    if (!metric || metric[1] !== "number")
      insufficient(
        "Indica o valor a comparar neste quadro, por exemplo o montante, o tempo de espera ou o número de registos."
      );
    const total = rows.length;
    rows = rows.filter((r) => finite(r[col]));
    if (!rows.length)
      insufficient("O campo pedido está sem valor nos registos seleccionados.");
    if (p.op === "maximo" || p.op === "minimo") {
      const desc = p.op === "maximo";
      rows = [...rows].sort((a, b) =>
        desc ? Number(b[col]) - Number(a[col]) : Number(a[col]) - Number(b[col])
      );
      const n = Number(rows[0][col]);
      const winners = rows.filter((r) => r[col] === n);
      const subject =
        p.subjectColumn != null && p.subjectColumn >= 0 ? p.subjectColumn : 0;
      if (
        (subject !== 0 && cols[subject]?.[1] !== "text") ||
        winners.some((r) => r[subject] == null || r[subject] === "")
      )
        insufficient(
          "O quadro não identifica a entidade pedida nos registos com esse valor."
        );
      const names = Array.from(
        new Set(
          winners.map(
            (r) =>
              String(r[subject]) +
              (ixDate >= 0 ? " (" + showDate(String(r[ixDate])) + ")" : "")
          )
        )
      );
      sentence = `${nearestLabel(names)} — ${value(n, unit)} (${label.toLocaleLowerCase("pt")}, ${desc ? "máximo" : "mínimo"}${target}).`;
      if (d.id.startsWith("sico-")) {
        const when =
          d.id === "sico-municipality" ? "na semana iniciada a" : "em";
        const selectedDates = Array.from(
          new Set(
            winners.map(
              (r) =>
                String(r[0]) + " " + when + " " + showDate(String(r[ixDate]))
            )
          )
        );
        sentence =
          "O " +
          (desc ? "máximo" : "mínimo") +
          " registado foi de " +
          value(n, "óbitos") +
          " · " +
          nearestLabel(selectedDates) +
          ".";
      }
      if (rows.length < total)
        sentence += ` Há valores publicados para ${num(rows.length)} de ${num(total)} registos.`;
    } else if (p.op === "somar") {
      const service =
        d.id === "dias-reportados" &&
        p.project === "observatorio-das-urgencias";
      const football =
        d.id === "jogos-historicos" &&
        p.project === "atlas-do-futebol" &&
        col === 8;
      if (service) {
        const days = new Set(rows.map((r) => String(r[1])));
        const ordered = Array.from(days)
          .sort()
          .map((t): [string, number] => [t, 1]);
        if (
          rows.length !== total ||
          !completeDailyPeriod(ordered, p.from, p.to) ||
          new Set(rows.map((r) => JSON.stringify([r[1], r[5]]))).size !== total
        )
          insufficient(
            "A série não cobre todos os dias pedidos ou tem registos de serviço incompletos. Escolhe um intervalo com dados publicados."
          );
      }
      const purchases =
        p.project === "o-estado-compra" &&
        ["base-years", "base-methods", "base-regions"].includes(d.id);
      if (purchases && d.id === "base-years" && (p.from || p.to)) {
        const years = rows.map((r) => String(r[0])).sort();
        if (
          !givenEndpoints(p, years[0], years[years.length - 1]) ||
          years.length !==
            Number(years[years.length - 1]) - Number(years[0]) + 1
        )
          insufficient(
            "A série não cobre todos os anos de publicação pedidos. Escolhe um intervalo contínuo com dados disponíveis."
          );
      }
      if (!["€", "kg"].includes(unit) && !service && !football && !purchases)
        insufficient(
          "Este quadro não documenta um total aditivo para a medida pedida."
        );
      const sum = rows.reduce((n, r) => n + Number(r[col]), 0);
      sentence = `${label}${target}: ${value(sum, unit)}, somando ${num(rows.length)} registos com valor${rows.length !== total ? " de " + num(total) : ""}.`;
      if (purchases) {
        const amount =
          col === 2
            ? rows.reduce((n, r) => n + Math.round(Number(r[col]) * 100), 0) /
              100
            : sum;
        sentence =
          "O Estado Compra · " +
          value(amount, unit) +
          (col === 2 ? " de preço contratual conhecido" : " publicados") +
          target +
          (selectedPeriod(p)
            ? " (" + selectedPeriod(p) + ")"
            : " na edição consultada") +
          ". " +
          d.note.split(" Versão ")[0];
      }
      if (service || football)
        sentence =
          label +
          target +
          " · " +
          num(sum) +
          " em " +
          num(rows.length) +
          (service
            ? " registos diários de serviço comunicados ao SNS"
            : " jogos com resultado publicado") +
          (selectedPeriod(p) ? " (" + selectedPeriod(p) + ")" : "") +
          ".";
      if (
        d.id === "beneficiarios" &&
        p.project === "beneficios-fiscais-portugal"
      ) {
        sentence =
          "Soma das fichas" +
          target +
          " · " +
          value(sum, unit) +
          " em " +
          num(rows.length) +
          " registos.";
        if (!p.filters.length)
          sentence += " " + d.note.split("entidade. ").at(-1);
      }
    } else if (p.op === "comparar" || p.op === "diferenca") {
      const pairs = Array.from(grouped).filter(
        ([, terms]) => terms.length === 2
      );
      if (pairs.length === 1 && (!p.from || p.from === p.to)) {
        const [place, terms] = pairs[0];
        const both = terms.map((term) =>
          rows.filter((r) => fold(String(r[place])) === term)
        );
        if (both.some((matches) => matches.length === 0))
          insufficient(
            "Para esta comparação, indica o nome exacto das duas entidades."
          );
        const common =
          ixDate < 0
            ? ""
            : both[0]
                .map((r) => String(r[ixDate]))
                .filter((t) => both[1].some((r) => String(r[ixDate]) === t))
                .sort()
                .at(-1);
        if (ixDate >= 0 && !common)
          insufficient("As entidades não têm valores no mesmo período.");
        const selected = both.map((matches) =>
          matches.filter((r) => ixDate < 0 || r[ixDate] === common)
        );
        if (selected.some((matches) => matches.length !== 1))
          insufficient(
            "Há vários registos para cada entidade. Indica também a categoria ou o período."
          );
        const [a, b] = selected.map((matches) => matches[0]);
        const delta = Number(b[col]) - Number(a[col]);
        const diffUnit = /^(%|percentag)/i.test(unit)
          ? "pontos percentuais"
          : unit;
        const when = common ? " em " + showDate(common) : "";
        sentence = `${label}${when} — ${a[place]}: ${value(Number(a[col]), unit)}. ${b[place]}: ${value(Number(b[col]), unit)}. A diferença é de ${value(Math.abs(delta), diffUnit)}.`;
        return {
          sentence,
          columns: cols,
          rows: [a, b],
          points,
          unit,
          highlight,
          period: common ? showDate(common) : period,
        };
      }
      if (ixDate < 0)
        insufficient("Indica duas entidades do quadro para comparar.");
      if (new Set(rows.map((r) => r[0])).size !== 1)
        insufficient(
          "Indica uma só entidade ou um território para comparar os dois períodos."
        );
      rows = [...rows].sort((a, b) =>
        String(a[ixDate]).localeCompare(String(b[ixDate]))
      );
      const a = rows[0],
        b = rows[rows.length - 1];
      if (
        rows.length < 2 ||
        !givenEndpoints(p, String(a[ixDate]), String(b[ixDate]))
      )
        insufficient("Os dois períodos pedidos não têm valores comparáveis.");
      sentence = `${a[0]} — ${label}: ${value(Number(a[col]), unit)} em ${showDate(String(a[ixDate]))} e ${value(Number(b[col]), unit)} em ${showDate(String(b[ixDate]))}.`;
      points = rows.map((r) => [String(r[ixDate]), Number(r[col])]);
      highlight = [String(a[ixDate]), String(b[ixDate])];
    } else {
      if (rows.length !== 1)
        insufficient(
          "Há vários registos que correspondem à pergunta. Indica a entidade e o período, ou pede o maior, o menor ou a lista."
        );
      const r = rows[0];
      if (total !== 1)
        insufficient(
          "Existem outros registos sem valor. Indica o período e a entidade."
        );
      sentence = `${r[0]}${ixDate >= 0 ? " (" + showDate(String(r[ixDate])) + ")" : ""} — ${label}: ${value(Number(r[col]), unit)}.`;
    }
  }
  if (p.op === "contar" && (d.live === "casos" || d.live === "natal")) {
    const political = d.live === "casos",
      ix = political ? 7 : 9;
    const types = political
      ? [
          ["Caso", "caso", "casos"],
          ["Ficha documental", "ficha documental", "fichas documentais"],
        ]
      : [
          ["Contrato indexado", "contrato indexado", "contratos indexados"],
          [
            "Pista em apuramento",
            "pista em apuramento",
            "pistas em apuramento",
          ],
        ];
    const parts: string[] = [];
    for (const [type, one, many] of types) {
      const count = rows.filter((r) => r[ix] === type).length;
      if (count) parts.push(num(count) + " " + (count === 1 ? one : many));
    }
    const label = political ? "Casos de Política" : "Natal em Contas";
    const constraints = p.filters
      .filter((f) => f.column !== ix)
      .map((f) => f.value);
    const limits = [...constraints, selectedPeriod(p)].filter(Boolean);
    if (rows.every((r) => types.some(([type]) => r[ix] === type)))
      sentence =
        label +
        (limits.length ? " (" + limits.join(" · ") + ")" : "") +
        " — " +
        parts.join(" e ") +
        ".";
  }
  if (d.id.startsWith("sico-anual-") && p.op === "ultimo" && rows.length === 1)
    sentence =
      String(rows[0][0]) +
      " (" +
      String(rows[0][1]) +
      ") · " +
      value(Number(rows[0][2]), "óbitos") +
      ".";
  if (d.id === "sns-nacional" && rows.some((r) => r[9] === "Parcial"))
    sentence += " A selecção inclui dias com cobertura parcial.";
  if (d.id === "infocursos" && p.op === "contar")
    sentence +=
      " Contam-se as ofertas, incluindo as que não têm taxa de permanência.";
  if (geo && action && rows.some((r) => r[6] === "Pro"))
    sentence += " A fonte assinala dados provisórios.";
  if (geo && action && rows.some((r) => String(r[6]).includes("┴")))
    sentence += " A fonte assinala uma quebra de série.";
  if (
    p.project === "escolas-em-contexto" &&
    d.id === "resultados-escolas" &&
    p.op === "contar"
  )
    sentence += " Só estão incluídas observações com pelo menos 30 alunos.";
  return { sentence, columns: cols, rows, points, unit, highlight, period };
}
export function encodePlan(p: Plan) {
  return Buffer.from(JSON.stringify(p)).toString("base64url");
}
export async function resolvePlan(plan: Plan): Promise<Proof> {
  const p = planSchema.parse(plan),
    c = await getCatalogue();
  if (p.from && p.to && p.from > p.to)
    insufficient("O início do período é posterior ao fim.");
  const lookup = (project: string, id: string) =>
    c.entries.find((e) => e.project === project && e.id === id);
  const entry = lookup(p.project, p.id),
    project = c.projects.find((x) => x.slug === p.project);
  if (!entry || !project)
    throw new Clarify("Este indicador não consta desta edição.");
  const read = async (e: typeof entry) => {
    try {
      return await getDatum(e, p);
    } catch (error) {
      if (error instanceof SourceScope) throw new Clarify(error.message);
      throw error;
    }
  };
  if (
    entry.columns &&
    [p.column, p.subjectColumn ?? -1, ...p.filters.map((f) => f.column)].some(
      (i) => i >= entry.columns!.length
    )
  )
    throw new Clarify("A coluna pedida não existe neste quadro.");
  if (entry.allowed && !entry.allowed.includes(p.op))
    throw new Clarify("Esta operação não se aplica à série seleccionada.");
  if (p.filters.some((f) => !fold(f.value)))
    throw new Clarify("Usa um filtro com letras ou algarismos.");
  if (
    entry.id === "diagnosticos-unidades" &&
    p.op === "ultimo" &&
    p.from &&
    p.to &&
    p.from !== p.to
  )
    insufficient("Indica um ano ou escolhe a comparação entre dois períodos.");
  const d = await read(entry),
    other = p.other ? lookup(p.otherProject, p.other) : undefined;
  if (other && p.otherProject !== p.project && !compatibleSeries(entry, other))
    insufficient(
      "As duas séries não têm uma correspondência verificada de população, unidade, período e base de cálculo."
    );
  const match = other && compatibleSeries(entry, other);
  if (
    p.other &&
    (!other || (!match && (other.kind !== "series" || entry.kind !== "series")))
  )
    insufficient("A comparação exige duas séries identificadas.");
  if (entry.kind === "series" && p.filters.length)
    insufficient("Esta série não contém a desagregação pedida.");
  const toSeries = (datum: Datum): Datum => {
    if (!match || datum.kind === "series") return datum;
    if (p.filters.length || datum.rows.some((r) => r[0] !== "Série publicada"))
      throw new Clarify("Indica uma série sem variantes para este cruzamento.");
    return {
      ...datum,
      kind: "series",
      rows: datum.rows.map((r) => [r[1], r[2]]),
    };
  };
  let main = toSeries(d);
  let otherDatum = other ? toSeries(await read(other)) : undefined;
  if (match && otherDatum) {
    // A generic index label is only equivalent for the same provider ID,
    // a verified reference year, and exactly the same complete observations.
    const bp =
      entry.project === "memoria-economica-portugal" ? main : otherDatum;
    const series = bp === main ? otherDatum : main;
    if (
      bp.unit === "Índice (2025=100)" &&
      series.unit === "Índice" &&
      bp.rows.some(([t, n]) => t === "2025" && n === 100) &&
      bp.rows.length === series.rows.length &&
      bp.rows.every(
        ([t, n], i) => t === series.rows[i][0] && n === series.rows[i][1]
      )
    ) {
      if (bp === main) otherDatum = { ...series, unit: bp.unit };
      else main = { ...series, unit: bp.unit };
    }
    const a = observed(main, p),
      b = observed(otherDatum, p);
    if (
      !a.length ||
      !b.length ||
      !givenEndpoints(p, a[0][0], a[a.length - 1][0]) ||
      a.length !== b.length ||
      a.some(([t], i) => t !== b[i][0] || (i > 0 && a[i - 1][0] === t))
    )
      insufficient(
        "As duas edições não cobrem os mesmos períodos pedidos. Escolhe datas comuns às duas séries."
      );
  }
  const r =
    main.kind === "series"
      ? await timeSeries(main, p, otherDatum)
      : table(main, p);
  const digest = createHash("sha256")
    .update(JSON.stringify([r.columns, d.source, otherDatum?.source]))
    .update("\n");
  for (const row of r.rows) digest.update(JSON.stringify(row)).update("\n");
  const stamp = digest.digest("hex");
  return {
    ...r,
    title: d.title,
    source: d.source,
    otherSource: otherDatum?.source,
    otherTitle: otherDatum?.title,
    note: d.note,
    project: project.title,
    projectHref: project.href,
    edition: c.edition,
    date: d.live ? new Date().toISOString().slice(0, 10) : c.date,
    href:
      "/datapolis/evidencia?v=" +
      c.edition +
      "&q=" +
      encodePlan(p) +
      "&prova=" +
      stamp,
  };
}
