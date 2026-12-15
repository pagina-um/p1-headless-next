import { fold, type Plan } from "./modelo";
import { Clarify } from "./resolver";

type Period = { from: string; to: string; years: string[] };
type Filter = Plan["filters"][number];
const onlyYear = /^(?:19|20)\d\d$/;
const names =
  "janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro".split(
    " "
  );
export function normalDates(s: string) {
  return s
    .replace(
      /\b(\d{1,2})[\/.](\d{1,2})[\/.]((?:19|20)\d{2})\b/g,
      (_, day, m, y) =>
        y + "-" + m.padStart(2, "0") + "-" + day.padStart(2, "0")
    )
    .replace(
      /\b(?:(\d{1,2})(?:\s+de)?\s+)?(janeiro|fevereiro|mar[çc]o|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)(?:\s+de)?\s+((?:19|20)\d{2})\b/gi,
      (_, day, m, y) =>
        y +
        "-" +
        String(names.indexOf(fold(m)) + 1).padStart(2, "0") +
        (day ? "-" + day.padStart(2, "0") : "")
    );
}
export function withoutDates(s: string) {
  return fold(
    s.replace(
      /\b(?:entre|de|desde|no ano de|em|ate|até|a partir de|no mês de|no dia)?\s*\b(?:19|20)\d\d(?:-\d\d(?:-\d\d)?)?(?:\s+(?:e|a|até|ate|ou|com|para)\s+(?:19|20)\d\d(?:-\d\d(?:-\d\d)?)?)?\b/gi,
      " "
    )
  );
}
export function plan(
  project: string,
  id: string,
  d: Period,
  op: Plan["op"],
  column = -1,
  filters: Filter[] = []
): Plan {
  return {
    project,
    id,
    op,
    column,
    filters,
    from: d.from,
    to: d.to,
    other: "",
    otherProject: "",
  };
}
export const ft = (column: number, value: string) => ({ column, value });
export function action(q: string, d: Period): Plan["op"] {
  if (/\b(menos|menor|minim[oa]|mais baix[oa])\b/.test(q)) return "minimo";
  if (/\b(mais|maior|maxim[oa])\b/.test(q)) return "maximo";
  if (
    /\b(list[aer]|mostra|quais|por ano|por concelho|por municipio|por distrito)\b/.test(
      q
    )
  )
    return "listar";
  return d.years.length === 2 ||
    /\b(compar\w+|diferenca|variou|evoluiu|evolucao)\b/.test(q)
    ? "comparar"
    : "ultimo";
}
// A published total is a separate series. Do not add crime categories or territorial levels.
const groups: [RegExp, string, string][] = [
  [/\bcontra (?:o )?patrimonio\b/, "Contra o património", "599"],
  [/\bcontra (?:as )?pessoas\b/, "Contra as pessoas", "599"],
  [/\bcontra (?:o )?estado\b/, "Contra o Estado", "599"],
  [/\bcontra (?:a )?vida em sociedade\b/, "Contra a vida em sociedade", "599"],
  [
    /\bcontra (?:os )?animais (?:de )?companhia\b/,
    "Contra animais companhia",
    "599",
  ],
  [
    /\bcontra (?:a )?identidade cultural (?:e )?integridade pessoal\b/,
    "Contra a identidade cultural, integridade pessoal",
    "599",
  ],
  [/\blegislacao avulsa e outros\b/, "Legislação Avulsa e Outros", "599"],
  [
    /\bfurtos? (?:em|nas?|de) (?:casas?|habitacoes|habitacao|residencias?)\b/,
    "Furto em residência",
    "600",
  ],
  [
    /\bfurtos? (?:em|nos?) veiculos? motorizados?\b/,
    "Furto em veículo motorizado",
    "600",
  ],
  [
    /\bfurtos? em edificios? (?:comercia(?:l|is)) ou industriais?\b/,
    "Furto em edifício comercial ou industrial",
    "600",
  ],
  [
    /\bviolencia domestica contra (?:o )?conjuge ou analogos\b/,
    "Violência doméstica contra cônjuge ou análogos",
    "600",
  ],
];
const strip = (s: string) => s.replace(/\s+/g, " ").trim();
const fillers =
  /^(?:a|as|o|os|ao|dos?|das?|de|no|na|do|pelas?|pelos?|por|para|com|se|e|em|houve|havia|ha|eram?|sao|sido|foram|foi|que|qual|quais|quanta?s?|quantos?|quando|ano|anos|cada|localidade|territorio|numero|total|registos?|contagem|criminalidade|crimes?|participacoes|ocorrencias|regist\w*|registr\w*|ocorrer\w*|contabiliza\w*|participad\w*|cometid\w*|reportad\w*|policia[s]?|autoridades|policiais|seguranca|publica|diz|me|mostra|lista|apresenta|indica|da|dados|diferenca|compar\w*|evoluiu|evolucao|variou|entre|mais|menos|menor|maior|maximo|minimo|teve|tiveram|taxa|densidade|cidade|anual|concelhos?|municipios?|nacional|portugueses|portugues|portugal)$/;
export function securityQuestion(raw: string, d: Period): Plan | undefined {
  const q = withoutDates(raw);
  if (
    !/\b(crimes?|criminalidade|furtos?|violencia domestica|participacoes criminais)\b/.test(
      q
    )
  )
    return;
  if (
    /\b(tribunal|condena\w*|detidos|arguidos|sentencas|processos|acusados|julgados|vitimas|prisao|reclusos)\b/.test(
      q
    )
  )
    return;
  if (
    /\b(distritos?|freguesias?|ilhas?|bairro (?:de|do|da|dos|das)|area metropolitana|grande lisboa|grande porto|regiao (?:norte|centro|de))\b/.test(
      q
    )
  )
    throw new Clarify(
      "Indica um concelho ou selecciona o quadro territorial do RASI. Os totais municipais não representam o distrito ou a freguesia."
    );
  if (d.years.some((y) => !onlyYear.test(y)))
    throw new Clarify(
      "Os quadros de criminalidade por concelho são anuais. Indica o ano a consultar."
    );
  if (d.years.length > 2)
    throw new Clarify("Indica dois anos ou um intervalo contínuo.");
  const density = /\b(densidade|por (?:km ?2|quilometro quadrado))\b/.test(q);
  const rate =
    /\b(taxa|por (?:cada )?(?:mil|1000|1 000)(?: habitantes| residentes)?)\b/.test(
      q
    );
  const hits = groups.filter(([re]) => re.test(q));
  if (hits.length > 1 || (density && rate))
    throw new Clarify(
      "Escolhe uma categoria e uma unidade para comparar os territórios."
    );
  const [re, cat, code] = hits[0] ?? [null, "Total", "599"];
  let scope = strip(
    (re ? q.replace(re, " ") : q).replace(
      /\bpor (?:cada )?(?:(?:mil|1000|1 000)(?: habitantes| residentes)?|km ?2|quilometro quadrado)\b/g,
      " "
    )
  );
  const ranking =
    /\b(?:que|qual|quais|os?|as?) (?:os? |as? )?(?:municipios?|concelhos?) (?:de portugal |portugueses? )?(?:com|que|tem|teve|regist\w+|apresent\w+|houve|tiveram|ha|foram)\b/.test(
      scope
    ) ||
    (/\b(?:por|cada|todos os|nos|dos|os) (?:concelhos?|municipios?)\b/.test(
      scope
    ) &&
      !/\b(?:concelhos|municipios) (de|da|do|das|dos)\b/.test(scope));
  let op = action(q, d);
  let places: string[] = [];
  const filters: Filter[] = [];
  const tail =
    /\s+(?:foi |se )?(?:regist\w*|ocorreram|houve|havia|ha|foram|teve|tiveram|qual|quantos|quantas|por mil|por cada|com mais|com menos|com o maior|com o menor|no ano|por ano|nos anos|desde|entre|e quantos|em portugal|segundo|que|de acordo)\b/;
  const prefix =
    /\b(?:nos? |nas? |d[oe]s? |as? |o |em |para )?(?:concelhos?|municipios?|cidade) (?:de |do |da |dos |das )?/;
  if (!ranking) {
    const parts = scope.match(prefix);
    const bare =
      !parts &&
      scope.match(
        /\b(?:em|no|na|para|entre) (?!que |qual |cada |portugal\b|todo |todo o |ano|todos |termos |media |numeros |policia|residencia|registos? |veiculo|edificio|habitacao|casa)(?=[a-z])/
      );
    const pre = parts || bare;
    if (pre && pre.index !== undefined) {
      const rem = scope.slice(pre.index + pre[0].length);
      const names = rem
        .split(tail)[0]
        .replace(
          /\s+(?:em|de|e|no|ate|entre|desde|para|do ano|do|no periodo)$/,
          ""
        )
        .trim();
      if (
        names &&
        !/^(?:a|o|os|as|foi|foram|regist\w+|teve|tem|houve|com|que|qual|cada|portugal|mais|menos)\b/.test(
          names
        )
      ) {
        places = names
          .split(/\s+(?:e|vs|versus|com)\s+/)
          .map((s) =>
            s
              .replace(
                /^(?:(?:no|na|em|o|a) )?(?:(?:concelho|municipio) )?(?:de |da |do |dos |das )?/,
                ""
              )
              .trim()
          );
        places = places.map((t) =>
          t
            .replace(
              /^(lagoa|calheta) (?:nos |dos |em |de |da )?(?:acores|raa|regiao autonoma dos acores)$/,
              "$1 r a a"
            )
            .replace(
              /^calheta (?:na |da |em |de )?(?:madeira|ram|regiao autonoma da madeira)$/,
              "calheta r a m"
            )
            .replace(/^lagoa (?:no |do )?algarve$/, "lagoa")
        );
        if (places.length > 2 || places.some((t) => !t || t.length > 95))
          throw new Clarify("Indica um concelho ou dois concelhos a comparar.");
        scope = strip(
          scope.slice(0, pre.index) + " " + rem.slice(names.length)
        );
      }
    }
  }
  if (
    !scope.split(" ").every((w) => !w || fillers.test(w)) ||
    /\b(violencia domestica|furtos?)\b/.test(scope)
  )
    throw new Clarify(
      "Indica a categoria de crime, o concelho e o ano. Para consultar as categorias disponíveis, abre o quadro municipal do Atlas da Segurança."
    );
  if (!ranking && !places.length && !/\b(portugal|nacional)\b/.test(q))
    throw new Clarify(
      "Indica o concelho ou Portugal para consultar a criminalidade registada."
    );
  if (
    ranking &&
    (!d.from || d.to !== d.from || !["maximo", "minimo", "listar"].includes(op))
  )
    throw new Clarify(
      "Para ordenar os concelhos, indica um único ano e se pretendes o máximo ou o mínimo."
    );
  if (places.length === 2) op = "comparar";
  if (!ranking && !places.length) places = ["Portugal"];
  if (density && places.includes("Portugal"))
    throw new Clarify(
      "A densidade deste quadro é municipal. Indica um concelho."
    );
  if (places.length === 2 && d.from !== d.to)
    throw new Clarify(
      "Compara dois municípios num ano ou o mesmo município em dois anos."
    );
  if (!d.years.length && op === "ultimo")
    throw new Clarify(
      "Indica o ano a que se refere a consulta de criminalidade."
    );
  const computed = rate && code === "599" && cat !== "Total";
  const category =
    density || computed
      ? cat === "Total"
        ? "Total de crimes registados"
        : cat === "Contra animais companhia"
          ? "Crimes contra animais de companhia"
          : cat === "Contra a identidade cultural, integridade pessoal"
            ? "Crimes contra a identidade cultural e integridade pessoal"
            : cat.startsWith("Contra")
              ? "Crimes " + cat.toLocaleLowerCase("pt")
              : cat
      : cat;
  for (const place of places) filters.push(ft(0, place));
  filters.push(
    ft(2, category),
    ft(3, places.includes("Portugal") ? "NUTS 2024" : "Município")
  );
  const id = density
    ? "municipios-densidade"
    : computed
      ? "municipios-taxa-calculada"
      : "municipios-" + (rate ? "995" : code) + "-2024";
  return plan("atlas-da-seguranca", id, d, op, 5, filters);
}
