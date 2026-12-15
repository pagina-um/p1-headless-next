import { fold, type Catalogue, type Entry } from "./modelo";

const ignored = new Set(
  fold(
    "a ao aos aquela aquele as ate com como contra da das de depois desde do dos dois e em entre era eram essa esse esta este foi foram fosse ha nos na nas no num numa o os ou para pela pelas pelo pelos por qual quais quando quantas quanto quantos que quem se sem seu seus sua suas tem tinha um uma uns umas os as ano anos ultimo ultima ultimos disponivel mais maior menores menos menor cresceu caiu registou teve tiveram valor valores mostra mostra-me diz dados grafico tabela DATA POLIS"
  ).split(" ")
);
const words = (s: string) =>
  fold(s)
    .split(" ")
    .filter((t) => t.length >= 2 && !/^\d+$/.test(t) && !ignored.has(t))
    .map((t) =>
      t.length > 5 ? t.replace(/(oes)$/, "ao").replace(/s$/, "") : t
    );
const aliases = [
  [/\b(pib|produto interno bruto)\b/, "PIB produto interno bruto"],
  [/\b(inflacao|ipc)\b/, "inflação preços consumidor"],
  [
    /\b(urgencia|urgencias|pulseira|triagem|amarela|laranja)\b/,
    "urgências hospital espera triagem",
  ],
  [/\b(desempreg\w*)\b/, "desemprego"],
  [/\b(populacao|habitantes|residentes)\b/, "população residente"],
  [/\b(deputad\w*|parlament\w*)\b/, "Caderno Parlamentar"],
  [/\b(contrat\w*|adjudic\w*|natal)\b/, "contratos natal contratação"],
  [/\b(camara|municipio|autarquia|concelho)\b/, "concelho"],
  [/\b(cada|lada)\b/, "pareceres acesso documentos"],
  [/\b(erc|regulador dos media)\b/, "ERC deliberações"],
  [/\b(nados vivos|nascimentos|nasceram)\b/, "nados vivos nascimentos"],
  [/\b(obitos|morreram|mortes)\b/, "óbitos mortalidade"],
  [/\b(futebol|golos|benfica|sporting)\b/, "futebol jogos"],
  [/\b(co2|dioxido de carbono)\b/, "emissões dióxido carbono"],
] as const;
type Doc = {
  e: Entry;
  primary: Set<string>;
  context: Set<string>;
  entities: Set<string>;
  title: string;
};
let searchIndex:
  | { version: string; docs: Doc[]; freq: Map<string, number> }
  | undefined;
function index(c: Catalogue) {
  const version = c.edition + "/" + c.entries.map(e => e.project + "/" + e.id + "/" + e.title).join("|");
  if (searchIndex?.version === version) return searchIndex;
  const titles = new Map(c.projects.map((p) => [p.slug, p.title]));
  const freq = new Map<string, number>();
  const docs = c.entries.map((e) => {
    const primary = new Set(
      words([e.title, e.terms, ...(e.columns ?? []).map((x) => x[0])].join(" "))
    );
    const context = new Set(words(titles.get(e.project) ?? ""));
    for (const t of Array.from(
      new Set(Array.from(primary).concat(Array.from(context)))
    ))
      freq.set(t, (freq.get(t) ?? 0) + 1);
    return {
      e,
      primary,
      context,
      entities: new Set(words(e.entities ?? "")),
      title: fold(e.title),
    };
  });
  return (searchIndex = { version, docs, freq });
}
export function candidates(c: Catalogue, q: string) {
  const { docs, freq } = index(c),
    f = fold(q);
  const tokens = new Set(words(q)),
    expanded = new Set(
      aliases.filter(([re]) => re.test(f)).flatMap(([, s]) => words(s))
    );
  for (const t of Array.from(tokens)) expanded.delete(t);
  const years = q.match(/\b(?:1[5-9]|20)\d\d\b/g) ?? [];
  const scores = docs
    .map((d) => {
      let score = 0,
        matches = 0;
      for (const [group, weight] of [
        [tokens, 1],
        [expanded, 0.48],
      ] as const)
        for (const t of Array.from(group)) {
          const idf = Math.min(
            6,
            Math.log(1 + docs.length / (1 + (freq.get(t) ?? 0)))
          );
          if (d.primary.has(t)) {
            score += weight * idf;
            matches++;
          } else if (d.entities.has(t)) {
            score += weight * idf * 0.53;
            matches++;
          } else if (d.context.has(t)) {
            score += weight * idf * 0.42;
            matches++;
          }
        }
      const exact = d.title.length > 4 && f.includes(d.title);
      if (exact) score += 20;
      if (
        d.e.kind === "series" &&
        years.some(
          (y) =>
            y < (d.e.first ?? "").slice(0, 4) ||
            y > (d.e.last ?? "9999").slice(0, 4)
        )
      )
        score -= 2;
      if (d.e.kind === "table" && d.e.columns) score += matches ? 0.4 : 0;
      if (matches && d.e.live) score += 1.5;
      return { e: d.e, score: matches || exact ? score : 0 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.e.title.length - b.e.title.length);
  const result = scores.slice(0, 18);
  const seen = new Set(result.map((x) => x.e.project));
  for (const x of scores) {
    if (!seen.has(x.e.project) && x.score >= scores[0].score * 0.38) {
      result.push(x);
      seen.add(x.e.project);
      if (result.length >= 26) break;
    }
  }
  return result;
}
