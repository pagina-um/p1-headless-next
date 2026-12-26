import { fold, type Catalogue, type Entry, type Plan } from "./modelo";
import { Clarify } from "./resolver";
import { pharmacovigilanceSlug } from "@/projectos/farmacovigilancia";
import { action, ft, plan, securityQuestion, withoutDates } from "./territorio";
type Period = { from: string; to: string; years: string[] };
type Filter = Plan["filters"][number];
const tidy = (t: string) => t.replace(/\s+/g, " ").trim();
const removeLead = (a: string) =>
  a.replace(
    /^(?:(?:a|as|o|os|qual|quais|foi|era|e|do|de|da|dos|das|total|numero|registos|valores?|mostra|me|indica|consulta|listar?|quantos|quantas|quanto|houve|existem|ha|constam|foram|que|no|na) )+/,
    ""
  );
function target(c: Catalogue, p: Plan) {
  const e = c.entries.find((t) => t.project === p.project && t.id === p.id);
  if (!e)
    throw new Clarify(
      "Não consegui confirmar a edição desta tabela. Consulta a fonte de origem ou tenta novamente."
    );
  if (e.allowed && !e.allowed.includes(p.op))
    throw new Clarify("Escolhe uma operação disponível neste quadro.");
  return p;
}
const recordBooks: [string, string, RegExp][] = [
  [
    "observatorio-das-urgencias",
    "sns-entidades",
    /^registos mensais de urgencias por entidade$/,
  ],
  [
    "observatorio-das-urgencias",
    "sns-social",
    /^registos (?:mensais )?de urgencias (?:do|no) sector social$/,
  ],
  [
    "observatorio-das-urgencias",
    "sns-gravida",
    /^registos (?:mensais )?(?:da|na) linha sns gravida$/,
  ],
  [
    "atlas-dos-cursos-superiores",
    "infocursos",
    /^(?:ofertas|cursos|registos) (?:no |do )infocursos$/,
  ],
  [
    "escolas-em-contexto",
    "dgeec-retencao",
    /^registos de retencao(?: ou desistencia)? (?:nas |das )?escolas$/,
  ],
  [
    "escolas-em-contexto",
    "dgeec-escolas",
    /^registos (?:de |das )?escolas (?:da |na )dgeec$/,
  ],
  [
    "atlas-imigracao",
    "atlas-fami-operacoes",
    /^(?:operacoes|projectos) (?:do |no )?fami(?: 2030)?$/,
  ],
  [
    "atlas-associacoes-ambiente",
    "subvencoes",
    /^subvencoes (?:publicas )?(?:das |as |para as )?associacoes de ambiente$/,
  ],
  [
    "atlas-associacoes-ambiente",
    "associacoes",
    /^associacoes de ambiente(?: no forum ambiente)?$/,
  ],
  [
    "atlas-associacoes-ambiente",
    "dirigentes",
    /^cargos (?:nos |dos )?orgaos sociais das associacoes de ambiente$/,
  ],
  [
    "corpus",
    "estudos",
    /^(?:estudos|relatorios)(?: publicos)? (?:do |no |pelo )?corpus$/,
  ],
  [
    "pareceres-cada",
    "pareceres",
    /^(?:pareceres|registos|fichas) (?:da |na |pela )?(?:cada|comissao de acesso aos documentos administrativos)$/,
  ],
  [
    "deliberacoes-erc",
    "decisoes",
    /^(?:deliberacoes|decisoes|registos) (?:da |na |pela )?(?:erc|entidade reguladora para a comunicacao social)$/,
  ],
  [
    "tribunal-de-contas",
    "publico-fichas",
    /^(?:fichas|registos|documentos) (?:do |no )?tribunal de contas$/,
  ],
  [
    "atlas-da-jurisprudencia",
    "acordaos",
    /^(?:acordaos|decisoes|registos) (?:judiciais |indexados )?(?:(?:no |do )?atlas (?:da )?jurisprudencia|dos tribunais)$/,
  ],
  [
    "casos-de-politica",
    "processos",
    /^(?:casos de politica|casos politicos|(?:casos|processos|registos|fichas) (?:no |na |em |do )?(?:arquivo )?casos de politica)$/,
  ],
  [
    "patrimonio-publico-doado",
    "cedencias",
    /^(?:cedencias|doacoes|registos)(?:(?: de| do| no) (?:patrimonio publico(?: doado)?|bens publicos))$/,
  ],
  [
    "natal-em-contas",
    "contratos",
    /^contratos (?:de |do )?natal(?: (?:no |do )?(?:arquivo|levantamento|datapolis))?$/,
  ],
  [
    "portugal-mineiro",
    "publico-concessoes",
    /^concessoes (?:mineiras )?historicas(?: (?:do |no )?(?:lneg|portugal mineiro))?$/,
  ],
  [
    "portugal-mineiro",
    "publico-direitos",
    /^(?:processos|direitos) (?:mineiros|do portugal mineiro)(?: (?:da |na )?dgeg)?$/,
  ],
  [
    "portugal-mineiro",
    "publico-documentos",
    /^documentos (?:de |dos )?(?:processos mineiros|portugal mineiro)$/,
  ],
  [
    "portugal-mineiro",
    "publico-sobreposicoes",
    /^(?:interseccoes|sobreposicoes) (?:no |do )?portugal mineiro$/,
  ],
  [
    "cinema-portugues-em-contas",
    "bilheteira-filmes",
    /^(?:filmes|longas metragens)(?: portugueses| de cinema portugues| do cinema portugues| no cinema portugues em contas)$/,
  ],
  [
    "cinema-portugues-em-contas",
    "apoios-filmes",
    /^apoios (?:ao |do )?cinema(?: portugues)?$/,
  ],
  [
    "sad-em-contas",
    "contas-sociedades",
    /^(?:contas|relatorios e contas|registos|balancos)(?: anuais)? (?:de |das |no )?(?:sociedades desportivas|sad)(?: em contas)?$/,
  ],
  [
    "estado-em-contas",
    "rubricas-orcamentais",
    /^(?:registos|rubricas|linhas) orcamentais(?: (?:no |do )?estado em contas)?$/,
  ],
  [
    "estado-em-contas",
    "series-orcamentais",
    /^observacoes (?:das |nas )?series orcamentais$/,
  ],
  [
    "caderno-parlamentar",
    "actividade-directa",
    /^deputados(?: (?:do |no )?(?:caderno parlamentar|parlamento|activo|assembleia da republica))?$/,
  ],
  [
    "caderno-parlamentar",
    "perguntas-directas",
    /^perguntas (?:parlamentares|dos deputados|no caderno parlamentar)$/,
  ],
  [
    "transparencia-dos-media",
    "contrapartes",
    /^(?:registos de )?contrapartes (?:declaradas )?(?:nos |dos |na )?(?:media|transparencia dos media)$/,
  ],
  [
    "atlas-dos-cursos-superiores",
    "acesso-fases",
    /^(?:linhas|registos|pares) (?:de |do |no )?acesso ao ensino superior$/,
  ],
  [
    "mapa-das-emissoes-industriais",
    "emissoes-registos",
    /^(?:declaracoes|registos) (?:de |das )?emissoes industriais$/,
  ],
  [
    "atlas-associacoes-ambiente",
    "contas-integrais",
    /^registos (?:das |de )?(?:contas das associacoes de ambiente|contas do forum ambiente)$/,
  ],
  [
    "observatorio-das-urgencias",
    "dias-reportados",
    /^registos (?:diarios )?(?:de |das |do |no )?(?:observatorio das )?urgencias(?: hospitalares)?$/,
  ],
];
const recordPrompt = (s: string) =>
  tidy(
    s.replace(
      /\b(?:foram|estao|se|ha|existem|havia|contabilizados?|constam|surgem|emitidos?|emitidas?|foram emitidos|aprovadas|registad[oa]s|produzidos|catalogad[ao]s|indexad[ao]s|publicad[ao]s|disponiveis|identificad[oa]s|proferidos|tomadas|arquivados|contabilizadas|encontram)\b/g,
      " "
    )
  )
    .replace(
      /^(?:quais (?:sao |as |os )*|quant[oa]s |numero de |lista (?:as |os |de )?|mostra (?:me )?(?:os |as )?|total de )/,
      ""
    )
    .replace(
      / (?:no arquivo|no datapolis|na base de dados|no total|nesse ano|por ano)$/,
      ""
    );
const selectMode = (q: string): Plan["op"] =>
  /\b(lista|quais|mostra|enumera)\b/.test(q) ? "listar" : "contar";
function demographic(q: string, d: Period) {
  const metrics: [RegExp, string][] = [
    [
      /\b(?:populacao residente|populacao|habitantes|residentes|pessoas (?:viviam|residiam|moravam|vivem))\b/,
      "pop",
    ],
    [/\b(?:nascimentos|nados vivos|nasceram)\b/, "births"],
    [/\b(?:mortes|obitos|morreram|faleceram)\b/, "deaths"],
    [/\bsaldo migratorio\b/, "netmig"],
    [/\bsaldo natural\b/, "natural"],
    [/\b(?:homens residentes|homens viviam)\b/, "male"],
    [/\b(?:mulheres residentes|mulheres viviam)\b/, "female"],
  ];
  if (
    d.years.some((y) => y.length !== 4) ||
    /\b(dia|dias|sico|idade|criancas|estrangeir\w*|causa|nacionalidade|pais de origem|internamento\w*|taxa|media)\b/.test(
      q
    )
  )
    return;
  const hit = metrics.find(([k]) => k.test(q));
  if (!hit) return;
  const t = tidy(q.replace(hit[0], " "));
  const place = t.match(
    /(?:^| )(?:no |na |do |da |de |em |para )?(?:((?:concelho|municipio|distrito)) (?:de |do |da |dos |das )?(.+?)|(portugal))$/
  );
  if (!place && !/\b(em|no|na) [a-z]+/.test(t)) return;
  const at = place ?? t.match(/(?:^| )(?:em |no |na )()([a-z][a-z ]*)$/);
  if (!at) return;
  const remain = t.slice(0, at.index).trim();
  if (
    !remain
      .split(" ")
      .every(
        (w) =>
          !w ||
          /^(?:quantos|quantas|quanto|qual|que|quais|o|a|os|as|era|eram|e|sao|existem|havia|tinha|teve|tem|foi|foram|pessoas|bebes|ano|anos|total|numero|de|se|registaram|registados|registadas|registou|houve|ocorreram|vivia|viviam|residiam|evoluiu|variou|como|compara|comparar|portuguesa)$/.test(
            w
          )
      )
  )
    return;
  const label = at[3] || at[2];
  if (
    !label ||
    /\b(populacao|habitantes|mortes|pessoas|por|com|idade|quanto|quantos|quantas|mais|menos)\b/.test(
      label
    )
  )
    return;
  const filters = [
    ft(0, label),
    ft(1, at[3] ? "pais" : at[1] === "distrito" ? "distrito" : "concelho"),
  ];
  return plan(
    "atlas-demografico",
    "ine-" + hit[1],
    d,
    action(q, d),
    4,
    filters
  );
}
export function questionPlan(
  c: Catalogue,
  question: string,
  d: Period
): Plan | undefined {
  if (/^quantas operacoes (?:do |no )fami 2030$/.test(fold(question)))
    return target(
      c,
      plan(
        "atlas-imigracao",
        "atlas-fami-operacoes",
        { from: "", to: "", years: [] },
        "contar"
      )
    );
  const q = withoutDates(question);
  if (!q || d.years.length > 2) return;
  if (!d.years.length && !d.from && !d.to) {
    if (/^quantos (?:concelhos|municipios) (?:no|em) municipios em contas$/.test(q))
      return target(c, plan("municipios-em-contas", "publico-contas", d, "contar"));
    const municipality = q.match(
      /^(?:contas|financas municipais) (?:do |de |da )?(?:municipio de |concelho de )?(?:nipc )?([5679][0-9]{8})$/
    );
    if (municipality)
      return target(c, plan("municipios-em-contas", "publico-contas", d, "listar", 0, [ft(0, municipality[1])]));
    if (/^quant(?:as fichas(?: de titular)?|os titulares) (?:no|em|tem o|tem os|nos|constam de) (?:os )?interesses do poder$/.test(q))
      return target(c, plan("os-interesses-do-poder", "publico-titulares", d, "contar"));
    if (/^quantas declaracoes (?:no|em|tem o|tem os|nos|constam de) (?:os )?interesses do poder$/.test(q))
      return target(c, plan("os-interesses-do-poder", "publico-declaracoes", d, "contar"));
    const parent = q.match(
      /^(?:qual (?:e )?a empresa mae|quem (?:consolida as contas|e a empresa mae)) (?:da empresa |da sociedade |do )?(?:nipc )?([5679][0-9]{8})$/
    );
    if (parent)
      return target(c, plan("quem-manda-nas-empresas", "publico-entidades", d, "listar", 0, [ft(0, parent[1])]));
    if (/^quant(?:os registos|as entidades) (?:com (?:endereco legal|sede) em portugal )?(?:na gleif|no quem manda nas empresas)$/.test(q))
      return target(c, plan("quem-manda-nas-empresas", "publico-entidades", d, "contar"));
    const funds: Record<string, number> = {
      "quantos projectos e operacoes dos fundos europeus": 1,
      "quantos projetos e operacoes dos fundos europeus": 1,
      "quantos beneficiarios identificados dos fundos europeus": 2,
      "qual o montante aprovado nos fundos europeus": 3,
      "quanto foi pago no prr": 4,
      "quantos contratos publicos do prr": 5,
      "qual o valor dos contratos publicos do prr": 6,
    };
    if (Object.hasOwn(funds, q))
      return target(c, plan("quem-vive-dos-fundos-europeus", "publico-sintese", d, "ultimo", funds[q]));
  }
  const safe = (p: Plan) => target(c, p);
  const imprensa = q.replace(
    / (?:(?:na base|no projecto|em|no|de|entre) )?farmaceuticas (?:e )?imprensa$/,
    ""
  );
  const baseIndicada = imprensa !== q;
  const ligacoes = imprensa.match(
    /^(lista|mostra|quais|quais sao|quantas|quantos|que)(?: as| os)? (fichas|ligacoes|parcerias|fichas de podcasts?|podcasts?|sessoes de media training|accoes de media training|acoes de media training|parcerias mediaticas|premios de jornalismo|bolsas de jornalismo)(?: das farmaceuticas(?: com a imprensa)?| entre farmaceuticas e imprensa)?$/
  );
  if (ligacoes && (baseIndicada || /(?:das farmaceuticas|entre farmaceuticas e imprensa|media training)/.test(imprensa))) {
    const filtros: Filter[] = [];
    if (d.from || d.to) {
      if (d.from !== d.to || !/^\d{4}$/.test(d.from)) return;
      filtros.push(ft(1, d.from));
    }
    const formato = ligacoes[2];
    if (formato.includes("podcast")) filtros.push(ft(6, "Podcast"));
    if (formato.includes("media training")) filtros.push(ft(6, "Media training"));
    if (formato === "parcerias mediaticas") filtros.push(ft(6, "Parceria mediática"));
    if (formato === "premios de jornalismo") filtros.push(ft(6, "Prémio de jornalismo"));
    if (formato === "bolsas de jornalismo") filtros.push(ft(6, "Bolsa de jornalismo"));
    return safe(plan("farmaceuticas-imprensa", "publico-ligacoes",
      { from: "", to: "", years: [] },
      ligacoes[1].startsWith("quant") ? "contar" : "listar", -1, filtros));
  }
  const declaracoes = baseIndicada && imprensa === "quantas declaracoes";
  const verba = imprensa.match(
    /^quanto (declararam as farmaceuticas|foi declarado pelas farmaceuticas|foi declarado) (?:a|as|aos|para|para as|para os) (empresas de comunicacao(?: social)?|orgaos de comunicacao social|imprensa|media|participantes(?: e intermediarios)?)$/
  );
  if (declaracoes || (verba && (baseIndicada ||
      (verba[1] !== "foi declarado" && !verba[2].startsWith("participantes"))))) {
    const col = declaracoes ? 1 : verba?.[2].startsWith("participantes") ? 3 : 2;
    if (!d.years.length && !d.from && !d.to)
      return safe(plan("farmaceuticas-imprensa", "publico-sintese", d, "ultimo", col));
    if (/^\d{4}$/.test(d.from) && /^\d{4}$/.test(d.to))
      return safe(plan("farmaceuticas-imprensa", "publico-anos", d,
        d.from === d.to ? "ultimo" : "somar", col));
  }
  const trials = q.match(
    /^quantos ensaios clinicos(?: (promovidos pela industria|concluidos sem resultados|concluidos|com apoio declarado))?(?: (?:com centros )?em portugal)?(?: (?:tiveram inicio|se iniciaram|comecaram|ha|existem|constam do registo))?$/
  );
  if (trials) {
    const slug = "ensaios-clinicos-portugal";
    const metric = new Map([
      ["promovidos pela industria", 2],
      ["concluidos", 3],
      ["concluidos sem resultados", 4],
      ["com apoio declarado", 5],
    ]);
    if (!d.years.length || (d.from === d.to && /^\d{4}$/.test(d.from))) {
      return safe(
        plan(
          slug,
          d.years.length ? "publico-anos" : "publico-sintese",
          d,
          "ultimo",
          metric.get(trials[1]) ?? 1
        )
      );
    }
    throw new Clarify("Indique um único ano de início dos ensaios clínicos.");
  }
  if (d.from === d.to && /^\d{4}$/.test(d.from)) {
    const benefits = /^quantas (contribuicoes|aceitacoes) (?:constam do|ha no) (?:arquivo )?saude as claras$/.exec(q);
    if (benefits)
      return safe(plan("saude-as-claras", "cobertura-anual", d, "ultimo", benefits[1] === "contribuicoes" ? 1 : 2));
    const water = /^(?:qual (?:foi |e )?a (?:percentagem|taxa) de |(?:qual |quanta )?)agua segura(?: houve| foi registada)?(?: em | no concelho de | no | na )(.+)$/.exec(q);
    const waterList = /^(?:lista|mostra) (?:a )?(?:percentagem de )?agua segura por (concelho|entidade gestora)$/.exec(q);
    if (water || waterList) {
      const slug = "a-agua-que-bebemos";
      if (waterList)
        return safe(plan(slug, waterList[1] === "concelho" ? "publico-concelhos" : "publico-entidades", d, "listar"));
      const place = water![1];
      if (["portugal continental", "continente"].includes(place))
        return safe(plan(slug, "publico-continente", d, "ultimo", 1));
      if (place === "portugal")
        throw new Clarify("A série nacional cobre Portugal continental. Indique o continente ou um concelho.");
      if (place === "lagoa")
        throw new Clarify("Indique Lagoa (Faro) ou Lagoa (Açores).");
      return safe(plan(slug, "publico-concelhos", d, "ultimo", 1, [ft(4, place)]));
    }
    const fires = /^(?:quantos incendios rurais|quantas ocorrencias de incendios rurais)(?: houve| se registaram| foram registad[oa]s)?(?: em portugal continental| no continente)?$/.test(q);
    const area = /^(?:qual (?:foi )?a area ardida (?:em |por )incendios rurais|quantos hectares arderam em incendios rurais)(?: em portugal continental| no continente)?$/.test(q);
    const breakdown = /^(?:lista|mostra) (?:os )?incendios rurais por (distrito|concelho)$/.exec(q);
    if (fires || area || breakdown) {
      const slug = "atlas-incendios-rurais";
      if (breakdown)
        return safe(plan(slug, breakdown[1] === "distrito" ? "publico-distritos" : "publico-concelhos", d, "listar"));
      return safe(plan(slug, "publico-anos", d, "ultimo", area ? 2 : 1));
    }
  }
  const directory = q.match(/^(?:quantos|quantas|lista os|lista as) (medicamentos|substancias(?: activas| ativas)?) (?:constam |ha |existem )?(?:no|do) (?:directorio (?:do )?)?observatorio de farmacovigilancia$/);
  if (directory) {
    if (d.years.length) throw new Clarify("O directório descreve a edição publicada. Para a contagem de medicamentos ou substâncias, retire o ano da pergunta.");
    const kind = directory[1] === "medicamentos" ? "Medicamento" : "Substância activa";
    return safe(plan(pharmacovigilanceSlug, "directorio", d, q.startsWith("lista") ? "listar" : "contar", -1, [ft(1, kind)]));
  }
  if (d.from === d.to && /^\d{4}$/.test(d.from) &&
      /^quantas notificacoes (?:recebeu o infarmed|foram recebidas pelo infarmed)$/.test(q))
    return safe(plan(pharmacovigilanceSlug, "infarmed-anual", d, "ultimo", 1));
  if (!d.years.length) {
    const programmes = q.match(
      /^(quantos|lista os) (?:programas(?: de governo)?|governos(?: constitucionais)?) (?:(?:ha|constam|estao) )?(?:no|do) (?:arquivo )?palavra de governo$/
    );
    if (programmes)
      return safe(
        plan(
          "palavra-de-governo",
          "publico-governos",
          d,
          programmes[1] === "quantos" ? "contar" : "listar"
        )
      );
    const records = q.match(
      /^(quantas|lista as) (?:fichas(?: activas)?|medidas)(?: do ([ivx]{1,5}) governo(?: constitucional)?)? (?:(?:ha|constam|estao) )?(?:no|do) (?:arquivo )?palavra de governo$/
    );
    if (records)
      return safe(
        plan(
          "palavra-de-governo",
          "publico-fichas",
          d,
          records[1] === "quantas" ? "contar" : "listar",
          -1,
          records[2] ? [ft(1, records[2].toUpperCase())] : []
        )
      );
  }
  if (!d.years.length && /^(?:quantos|lista os) governantes (?:estao |constam )?(?:no|do) (?:arquivo )?governantes e as suas redes$/.test(q))
    return safe(plan("governantes-e-as-suas-redes", "publico-governantes", d, q.startsWith("lista") ? "listar" : "contar"));
  if (!d.years.length && /^(?:quantas|lista as) (?:funcoes|ligacoes) externas (?:no|do) (?:arquivo )?governantes e as suas redes$/.test(q))
    return safe(plan("governantes-e-as-suas-redes", "publico-percursos", d, q.startsWith("lista") ? "listar" : "contar"));
  const externalRoles = !d.years.length && q.match(/^(quantas|lista as) (?:funcoes|ligacoes) externas (de|na|no) (.+)$/);
  if (externalRoles)
    return safe(plan("governantes-e-as-suas-redes", "publico-percursos", d, externalRoles[1] === "quantas" ? "contar" : "listar", -1, [ft(externalRoles[2] === "de" ? 0 : 1, externalRoles[3])]));
  if (
    /^(?:quantas ocorrencias|quantos registos|lista as ocorrencias|lista os registos) (?:(?:estao )?registad[oa]s |ha |constam )?(?:(?:no |do )?(?:observatorio (?:da |de )?)?|sobre (?:a )?|de |da |na )liberdade de imprensa(?: em portugal)?$/.test(q)
  )
    return safe(
      plan(
        "liberdade-de-imprensa",
        "publico-ocorrencias",
        d,
        q.startsWith("lista") ? "listar" : "contar"
      )
    );
  if (
    /^(?:quantos registos|quantas intervencoes|lista os registos|lista as intervencoes) (?:no|do) (?:arquivo )?fora de ordem$/.test(q)
  )
    return safe(
      plan(
        "fora-de-ordem",
        "publico-registos",
        d,
        q.startsWith("lista") ? "listar" : "contar"
      )
    );
  if (!d.years.length && /^(?:quantos|lista os) actos societarios (?:no|do) empresas em rede$/.test(q))
    return safe(plan("empresas-em-rede", "publico-actos", d, q.startsWith("quantos") ? "contar" : "listar"));
  if (!d.years.length && /^quantas (?:empresas|sociedades) (?:no|do) empresas em rede$/.test(q))
    return safe(plan("empresas-em-rede", "publico-empresas", d, "contar"));
  const company = q.match(/^(?:quem sao os socios e gerentes|quais os actos societarios) (?:do )?(?:nipc )?(5[0-9]{8})$/);
  if (company && !d.years.length)
    return safe(plan("empresas-em-rede", q.startsWith("quem") ? "publico-pessoas" : "publico-actos", d, "listar", 0, [ft(0, company[1])]));

  if (
    /\b(?:estado compra|portal base|contratos publicos|contratacao publica)\b/.test(
      q
    )
  ) {
    const clean = q
      .replace(
        /(?:^| )(?:(?:no|do|de|da|na|em|segundo) )?(?:o )?(?:estado compra|portal base|contratacao publica)\b/g,
        " "
      )
      .trim()
      .replace(/ +/g, " ");
    const count =
      /^(?:quantos|numero (?:total )?de|total de) contratos(?: publicos)?(?: foram publicados| publicados| houve| existem| ha)?$/.test(
        clean
      );
    const price =
      /^(?:qual (?:foi |e )?(?:o )?)?(?:valor|preco|montante)(?: contratual)?(?: total)? dos contratos(?: publicos)?(?: publicados)?$/.test(
        clean
      );
    if (count || price) {
      if (
        d.years.length === 2 &&
        !/\b(?:entre|de|desde) \d{4} (?:e|a|ate) \d{4}\b/.test(fold(question))
      )
        throw new Clarify(
          "Indica um intervalo contínuo de anos de publicação."
        );
      return safe(
        plan("o-estado-compra", "base-years", d, "somar", price ? 2 : 1)
      );
    }
    if (
      /^(?:mostra|lista|quais sao) (?:os )?contratos(?: publicos)?(?: publicados)? por (?:ano|distrito|procedimento)$/.test(
        clean
      )
    ) {
      return safe(
        plan(
          "o-estado-compra",
          clean.endsWith("ano")
            ? "base-years"
            : clean.endsWith("distrito")
              ? "base-regions"
              : "base-methods",
          d,
          "listar"
        )
      );
    }
    if (/\b(?:estado compra|portal base)\b/.test(q))
      throw new Clarify(
        "Em O Estado Compra podes consultar o número e o preço dos contratos por ano de publicação ou listar os totais por procedimento e distrito. Para filtrar contratos individuais, abre o projecto."
      );
  }
  if (
    /^(?:compara|confere|cruza) (?:o )?pib a precos correntes (?:nas duas memorias|na memoria economica e na memoria estatistica)$/.test(
      q
    )
  ) {
    const paired = c.entries.find(
      (e) =>
        e.project === "memoria-estatistica-portugal" &&
        /^stat-\d{2}-slep-12518356$/.test(e.id)
    );
    if (!paired)
      throw new Clarify("Falta a série correspondente numa das Memórias.");
    return safe({
      ...plan("memoria-economica-portugal", "bp-12518356", d, "comparar"),
      other: paired.id,
      otherProject: paired.project,
    });
  }
  const mortality = q.match(
    /^(?:em que|qual (?:foi )?o|qual (?:foi )?a) (dia|semana) (?:em que |com )?(?:se registaram |morreram |houve )?(mais|menos) (?:mortes|obitos|pessoas) (?:no |na |do |da )(distrito|concelho|municipio|regiao de saude) (?:de |do |da |dos |das )?(.+)$/
  );
  if (mortality) {
    const type =
      mortality[3] === "distrito"
        ? "district"
        : mortality[3] === "regiao de saude"
          ? "region"
          : "municipality";
    if ((mortality[1] === "semana") !== (type === "municipality"))
      throw new Clarify(
        "Os dados municipais do SICO são semanais. Para a pesquisa diária indica o distrito ou a região de saúde."
      );
    return safe(
      plan(
        "atlas-da-mortalidade",
        "sico-" + type,
        d,
        mortality[2] === "mais" ? "maximo" : "minimo",
        2,
        [ft(0, mortality[4])]
      )
    );
  }
  const age = q.match(
    /^em que dia morreram (mais|menos) pessoas (?:com |de )((?:[0-9]+ (?:a )?[0-9]+|85 ou mais|menos de 1) anos?)(?: em portugal)?$/
  );
  if (age)
    return safe(
      plan(
        "atlas-da-mortalidade",
        "sico-age",
        d,
        age[1] === "mais" ? "maximo" : "minimo",
        2,
        [ft(0, age[2].replace(/ (?:a) /, " "))]
      )
    );
  const resident = q.match(
    /^quantos obitos (?:de residentes |por residencia )(?:houve )?no concelho (?:de |do |da )?(.+?)(?: segundo o sico)?$/
  );
  if (resident && d.from && d.from === d.to)
    return safe(
      plan("atlas-da-mortalidade", "sico-anual-territories", d, "ultimo", 2, [
        ft(0, resident[1]),
      ])
    );
  const retention = q.match(
    /^(?:qual (?:foi |e )?a )?taxa de permanencia (?:no |do )curso ([a-z0-9]+) (?:do |no )estabelecimento ([a-z0-9]+)(?: no infocursos)?$/
  );
  if (retention && d.from && d.from === d.to)
    return safe(
      plan("atlas-dos-cursos-superiores", "infocursos", d, "ultimo", 13, [
        ft(4, retention[2]),
        ft(5, retention[1]),
      ])
    );
  if (
    /^quantos episodios de urgencia (?:houve |foram registados )?(?:em portugal|a nivel nacional)$/.test(
      q
    ) &&
    d.from &&
    d.from === d.to &&
    [7, 10].includes(d.from.length)
  )
    return safe(
      plan(
        "observatorio-das-urgencias",
        d.from.length === 7 ? "sns-mensal" : "sns-nacional",
        d,
        "ultimo",
        2
      )
    );
  const priority = q.match(
    /^quantos episodios de urgencia (?:com (?:a )?(?:prioridade |pulseira )?)?(vermelha|laranja|amarela|verde|azul|branca|sem triagem) (?:houve |foram registados )?(?:em portugal|a nivel nacional)$/
  );
  if (priority && d.from && d.from === d.to && d.from.length === 10) {
    const col: Record<string, number> = {
      vermelha: 3,
      laranja: 4,
      amarela: 5,
      verde: 12,
      azul: 13,
      branca: 14,
      "sem triagem": 15,
    };
    return safe(
      plan(
        "observatorio-das-urgencias",
        "sns-nacional",
        d,
        "ultimo",
        col[priority[1]]
      )
    );
  }
  const security = securityQuestion(question, d);
  if (security) return safe(security);
  const m = q.match(
    /^(?:quantos|qual (?:era |foi |e )?o numero de) (?:residentes estrangeiros|estrangeiros residentes|estrangeiros) (?:havia |residiam |viviam |existiam |residem |vivem )?(?:em |no |na )?(?:(?:concelho|municipio) (?:de |do |da |dos |das )?)?([a-z ]+?)(?: (?:segundo a |de acordo com a |segundo |pela )aima)?$/
  );
  if (
    m &&
    d.from &&
    d.from === d.to &&
    !/distrito|regiao|freguesia|nacionalidade|ine/.test(m[1])
  )
    return safe(
      plan("atlas-imigracao", "atlas-territorio-foreign", d, "ultimo", 2, [
        ft(0, m[1]),
        ft(3, m[1] === "portugal" ? "pais" : "concelho"),
      ])
    );
  const origin = q.match(
    /^quantos residentes (?:em portugal )?(?:de |com )?nacionalidade (?:de |do |da )?([a-z ]+?) (?:havia |existiam |residiam |viviam )?em portugal(?: segundo o ine)?$/
  );
  if (origin && d.from && d.from === d.to)
    return safe(
      plan("atlas-imigracao", "atlas-pais-residentes_ine", d, "ultimo", 2, [
        ft(0, origin[1]),
        ft(4, "nacionalidade"),
      ])
    );
  const press = q.match(
    /^(?:quantas|lista as|mostra as) (noticias|subvencoes|referencias na imprensa|cargos|documentos) (?:da |do |sobre a |sobre o )([a-z0-9]{2,18})(?: (?:no |do )forum ambiente)?$/
  );
  if (press && /forum ambiente/.test(q))
    return safe(
      plan(
        "atlas-associacoes-ambiente",
        press[1] === "subvencoes"
          ? "subvencoes"
          : press[1] === "cargos"
            ? "dirigentes"
            : press[1] === "documentos"
              ? "apa-documentos"
              : "imprensa",
        d,
        selectMode(q),
        -1,
        [ft(/noticias|imprensa/.test(press[1]) ? 4 : 1, press[2])]
      )
    );
  const docs = q.match(
    /^(?:quantos|quantas|lista os|lista as|mostra os|mostra as) (pareceres da cada|deliberacoes da erc) (?:sobre|com o tema|com a materia) (.+)$/
  );
  if (docs) {
    const cada = docs[1].includes("cada");
    return safe(
      plan(
        cada ? "pareceres-cada" : "deliberacoes-erc",
        "fichas-texto",
        d,
        selectMode(q),
        -1,
        [ft(9, docs[2])]
      )
    );
  }
  const demographicQuery = demographic(q, d);
  if (demographicQuery) return safe(demographicQuery);
  const clean = recordPrompt(q);
  const records =
    /\b(quantos|quantas|numero de|lista|mostra|quais|total de|enumera)\b/.test(
      q
    );
  if (records) {
    const requested = selectMode(q);
    const archive = (
      slug: string,
      id: string,
      column: number,
      value?: string
    ) =>
      safe(plan(slug, id, d, requested, -1, value ? [ft(column, value)] : []));
    if (
      /^(?:casos de politica|casos politicos|(?:casos|processos) (?:no |na |em |do )?(?:arquivo )?casos de politica)$/.test(
        clean
      )
    )
      return archive("casos-de-politica", "processos", 7, "Caso");
    if (
      /^(?:fichas documentais|documentos) (?:no |na |em |do |de )?(?:arquivo )?casos de politica$/.test(
        clean
      )
    )
      return archive("casos-de-politica", "processos", 7, "Ficha documental");
    if (
      /^contratos(?: indexados)? (?:de |do |no |em )?natal(?: em contas)?(?: (?:no |do )?(?:arquivo|levantamento|datapolis))?$/.test(
        clean
      )
    )
      return archive("natal-em-contas", "contratos", 9, "Contrato indexado");
    if (
      /^(?:registos|pistas(?: em apuramento)?) (?:de |do |no |em )?natal(?: em contas)?$/.test(
        clean
      )
    )
      return archive(
        "natal-em-contas",
        "contratos",
        9,
        clean.startsWith("pistas") ? "Pista em apuramento" : undefined
      );
    for (const [slug, id, re] of recordBooks) {
      if (re.test(clean)) return safe(plan(slug, id, d, selectMode(q)));
    }
  }
  const op = action(q, d);
  // Interpret geographical disaggregation separately from published national totals.
  if (/\b(beneficios fiscais|apoios publicos|subvencoes publicas)\b/.test(q)) {
    const tax = q.includes("beneficios fiscais"),
      slug = tax ? "beneficios-fiscais-portugal" : "atlas-dos-apoios-publicos";
    const nif = q.match(/\b(?:nif|nipc) (\d{9})\b/);
    if (nif && tax && !/taxa|tipo|categoria|imposto|irs|irc/.test(q))
      return safe(plan(slug, "beneficiarios", d, op, 3, [ft(2, nif[1])]));
    if (
      q
        .split(" ")
        .every((t) =>
          /^(?:a|o|as|os|ao|com|quanto|quantos|quantas|que|qual|quais|numero|montante|valor|soma|total|pagos|atribuidos|concedidos|beneficios|fiscais|liquidos|beneficiarios|entidades|receberam|apoios|publicos|subvencoes|publicas|dos|das|de|do|da|em|portugal|no|na|ano|registos|foram|foi|e|houve|ha|havia|existem|registados|constam|atingiram|somaram|teve|recebeu|recebeu|mais|menos|maior|menor|quem|comparar|compara|variou|evoluiu|entre|por|anual)$/.test(
            t
          )
        )
    ) {
      if (
        tax &&
        /\b(quem|qual|mais|menos)\b/.test(q) &&
        /beneficiario|recebeu|entidade/.test(q) &&
        /mais|menos|maior|menor/.test(q)
      )
        return safe(plan(slug, "beneficiarios", d, op, 3));
      if (!tax && /beneficiarios|entidades|quem|recebeu/.test(q))
        throw new Clarify(
          "Indica o beneficiário ou concedente. A contagem de apoios é distinta da contagem de entidades."
        );
      const count = tax
        ? /beneficiarios|quantas entidades/.test(q)
        : /quantos|quantas|numero|registos/.test(q);
      if (tax && /quantos beneficios/.test(q) && !count)
        throw new Clarify(
          "Indica se pretendes o número de beneficiários ou o valor dos benefícios fiscais."
        );
      return safe(plan(slug, "totais-directos", d, op, count ? 3 : 2));
    }
  }
  if (
    /\b(estrangeiros|estrangeiras|imigrantes)\b/.test(q) &&
    /\b(seguranca social|contribuintes)\b/.test(q)
  ) {
    const place = q.match(
      /\b(?:no |do |para o )distrito (?:de |da |do )?(.+)$/
    );
    const scope = place ? q.slice(0, place.index).trim() : q;
    if (
      scope
        .split(" ")
        .every((w) =>
          /^(?:a|o|as|os|de|da|do|ao|dos|das|na|no|em|para|com|por|seguranca|social|portugal|contribuintes|estrangeiros|estrangeiras|imigrantes|contribuiram|descontaram|pagaram|registados|inscritos|beneficiarios|prestacoes|pagas|novas|inscricoes|contribuicoes|total|numero|quantos|quantas|qual|foi|foram|eram|havia|ha|tinha|houve|montante|valor|quanto|entre|e|comparar|compara|variou|evoluiu|mensal|anual)$/.test(
            w
          )
        )
    ) {
      const id = /inscricoes/.test(q)
        ? 7
        : /beneficiarios/.test(q)
          ? 4
          : /prestacoes/.test(q)
            ? 6
            : /contribuicoes/.test(q)
              ? 3
              : 1;
      const monthly = d.from.length > 4 || !d.from || q.includes("mensal");
      return safe(
        plan(
          "atlas-imigracao",
          monthly && id === 1
            ? "contribuintes-directos"
            : "ss-" + (monthly ? "monthly" : "annual") + "-q" + id,
          d,
          op,
          2,
          [ft(0, place?.[1] ?? "Portugal")]
        )
      );
    }
  }
  const parliamentary = q.match(
    /^(?:quantos|quantas|numero de) (intervencoes|perguntas|iniciativas|deslocacoes) (?:fez |teve |apresentou |registou |d[oa] )?(?:o |a )?(?:deputad[oa] )?(.+)$/
  );
  if (
    parliamentary &&
    !d.from &&
    !/\b(deputados|partido|parlamento|governo|ministerio|assembleia)\b/.test(
      parliamentary[2]
    )
  )
    return safe(
      plan(
        "caderno-parlamentar",
        "actividade-directa",
        d,
        "ultimo",
        3 +
          ["intervencoes", "iniciativas", "perguntas", "deslocacoes"].indexOf(
            parliamentary[1]
          ),
        [ft(0, parliamentary[2])]
      )
    );
  const rankMP = q.match(
    /^(?:que|qual o|qual a) deputad[oa] (?:fez|teve|apresentou|com) (?:mais|menos) (intervencoes|perguntas|iniciativas|deslocacoes)$/
  );
  if (rankMP)
    return safe(
      plan(
        "caderno-parlamentar",
        "actividade-directa",
        d,
        op,
        3 +
          ["intervencoes", "iniciativas", "perguntas", "deslocacoes"].indexOf(
            rankMP[1]
          )
      )
    );
  const typed = clean.match(
    /^(?:acordaos|decisoes) (?:do |da |no |na )?(sta|stj|tc|tcas|tcan|trl|trp|trc|tre|trg|supremo tribunal administrativo|supremo tribunal de justica|tribunal constitucional)$/
  );
  if (typed && records)
    return safe(
      plan("atlas-da-jurisprudencia", "acordaos", d, selectMode(q), -1, [
        ft(typed[1].includes(" ") ? 2 : 10, typed[1]),
      ])
    );
  const schools = clean.match(
    /^escolas (?:do |com )?(1|2|3|primeiro|segundo|terceiro) (?:o )?ciclo(?: (?:do |no |de |em )?(?:concelho de |municipio de )?(.+))?$/
  );
  if (schools && records) {
    const k =
      ({ primeiro: 1, segundo: 2, terceiro: 3 } as Record<string, number>)[
        schools[1]
      ] ?? schools[1];
    return safe(
      plan("escolas-em-contexto", "resultados-escolas", d, selectMode(q), -1, [
        ft(4, k + "c"),
        ...(schools[2] ? [ft(2, schools[2])] : []),
      ])
    );
  }
  const match = clean.match(
    /^(jogos|partidas|incidencias|golos|autogolos|cartoes amarelos|cartoes vermelhos|substituicoes) (?:da |na |do |no )?(liga dos campeoes(?: da uefa)?|primeira liga|segunda liga|campeonato nacional feminino)$/
  );
  if (match && records) {
    const filters = [
      ft(
        2,
        match[2].startsWith("liga dos campeoes")
          ? "Liga dos Campeões da UEFA"
          : match[2]
      ),
    ];
    const category = (
      {
        autogolos: "Autogolo",
        "cartoes amarelos": "Cartão amarelo",
        "cartoes vermelhos": "Cartão vermelho",
        substituicoes: "Substituição",
      } as Record<string, string>
    )[match[1]];
    if (category) filters.push(ft(5, category));
    const games = /jogos|partidas/.test(match[1]);
    if (match[1] === "golos")
      return safe(
        plan("atlas-do-futebol", "jogos-historicos", d, "somar", 8, filters)
      );
    return safe(
      plan(
        "atlas-do-futebol",
        games ? "jogos-historicos" : "incidencias",
        d,
        selectMode(q),
        -1,
        filters
      )
    );
  }
  const poll = q.match(
    /^(?:qual (?:a |foi a )?(?:quantidade|massa) de |quantos (?:kg|quilogramas) de |quanto )(?:co2|dioxido de carbono) (?:foi |foram |se )?emitid[oa]s? (?:para o |no )(ar)(?: (?:em portugal|no concelho de (.+)))?$/
  );
  if (poll)
    return safe(
      plan(
        "mapa-das-emissoes-industriais",
        "emissoes-registos",
        d,
        "somar",
        4,
        [
          ft(2, "Dióxido de carbono (CO2)"),
          ft(3, "ar"),
          ...(poll[2] ? [ft(5, poll[2])] : []),
        ]
      )
    );
  const emergency = q.match(
    /^quantos (episodios|atendimentos|abandonos)(?: (?:de|nas|das|nos|de atendimento nas) urgencias?(?: hospitalares)?)? (?:houve|foram registados|se registaram|ocorreram)(?: (?:no|na|em|nas) (?:urgencias?(?: hospitalares)?(?: d[oa])? )?(.+))?$/
  );
  if (emergency && /urgencia/.test(q)) {
    const unit = emergency[2];
    return safe(
      plan(
        "observatorio-das-urgencias",
        "dias-reportados",
        d,
        "somar",
        emergency[1] === "abandonos" ? 3 : 2,
        unit && !/^(?:portugal|urgencias|urgencias hospitalares)$/.test(unit)
          ? [ft(0, unit)]
          : []
      )
    );
  }
  const media = q.match(
    /^(?:quem (?:e |era )?(?:o |a )?(proprietario|proprietaria|dono|dona|editor|responsavel) (?:do|da|de)|a quem pertence (?:a|o)) (?:jornal |revista )?(.+)$/
  );
  if (media)
    return safe(
      plan("transparencia-dos-media", "titulares", d, "listar", -1, [
        ft(0, media[2]),
      ])
    );
  const acct = q.match(
    /^(?:qual (?:foi |e |era )?o |quanto foi o |o )?(resultado liquido|activo total|passivo total|capital proprio|gastos com o pessoal) (?:da |do |de )?(?:associacao )?(.+)$/
  );
  if (acct) {
    const name = acct[2]
      .replace(/^(?:sad (?:da|do|de) )/, "")
      .replace(/ sad$/, "");
    if (/\bsad\b/.test(q))
      return safe(
        plan(
          "sad-em-contas",
          "contas-sociedades",
          d,
          op,
          (
            {
              "resultado liquido": 9,
              "activo total": 6,
              "passivo total": 7,
              "capital proprio": 8,
              "gastos com o pessoal": 16,
            } as Record<string, number>
          )[acct[1]],
          [ft(4, name)]
        )
      );
    return safe(
      plan("atlas-associacoes-ambiente", "contas-integrais", d, op, 3, [
        ft(/^[a-z]{2,9}$/.test(name) ? 4 : 0, name),
        ft(2, acct[1]),
      ])
    );
  }
  const grades = q.match(
    /^(?:qual (?:foi |e |era )?(?:a |o )?)?(nota (?:do ultimo colocado|de entrada)|vagas|colocados|candidatos)(?: (?:em|de) (.+?))? (?:na|da) (.+?) (?:na |da )?(1|2|3|primeira|segunda|terceira) (?:a )?fase$/
  );
  if (grades && grades[2])
    return safe(
      plan(
        "atlas-dos-cursos-superiores",
        "acesso-fases",
        d,
        op,
        grades[1].includes("nota")
          ? 14
          : grades[1] === "vagas"
            ? 12
            : grades[1] === "colocados"
              ? 13
              : 16,
        [
          ft(0, grades[2]),
          ft(3, grades[3]),
          ft(
            2,
            (
              { primeira: "1", segunda: "2", terceira: "3" } as Record<
                string,
                string
              >
            )[grades[4]] ?? grades[4]
          ),
        ]
      )
    );
  return exactQuestion(c, question, q, d);
}
// Exact public catalogue identifiers and constrained, named fields work without model inference.
function exactQuestion(
  c: Catalogue,
  raw: string,
  q: string,
  d: Period
): Plan | undefined {
  const filters: Filter[] = [];
  const code = raw.match(
    /(?:^|\s)(?:\[)?((?:stat-[a-z0-9_-]+|bp-[a-z0-9_-]+)|[a-z0-9-]+\/[a-z0-9_-]+)(?:\])?(?=\s|$|[?,;])/i
  )?.[1];
  const label = removeLead(q);
  let entry: Entry | undefined;
  if (code) {
    const [project, id] = code.includes("/") ? code.split("/") : ["", code];
    const entries = c.entries.filter(
      (t) => (!project || t.project === project) && t.id === id
    );
    if (entries.length !== 1) return;
    entry = entries[0];
    const pairs = Array.from(
      raw.matchAll(/([a-zA-ZÀ-ÖØ-öø-ÿ\d .ºª_-]+)\s*=\s*["«]([^"»]+)["»]/g)
    );
    for (const pair of pairs) {
      const idx =
        entry.columns?.findIndex(
          (col) => col[1] === "text" && fold(col[0]) === fold(pair[1])
        ) ?? -1;
      if (idx < 0)
        throw new Clarify(
          "O filtro não existe nesse quadro. Escolhe um dos campos indicados na consulta por base."
        );
      filters.push(ft(idx, pair[2]));
    }
    const extra = withoutDates(
      pairs.reduce((s, a) => s.replace(a[0], ""), raw.replace(code, ""))
    );
    if (
      extra &&
      !/^(?:(?:mostra|listar|lista|observacoes|registos|dados|de|do|em|numero|quantos|quantas|entre|e|qual|foi|valor|o|a|tabela|serie|indicador|consulta|compara|maximo|minimo) ?)+$/.test(
        extra
      )
    )
      return;
  } else {
    if (label.length < 5) return;
    const hits = c.entries.filter(
      (t) => fold(t.title) === label || fold(t.title) === q
    );
    if (hits.length !== 1) return;
    entry = hits[0];
  }
  const metrics = (entry.columns ?? [])
    .map((col, i) => (col[1] === "number" ? i : -1))
    .filter((i) => i >= 0);
  const op =
    entry.kind === "series"
      ? action(q, d)
      : /\b(quantos|quantas|numero de) registos\b/.test(q)
        ? "contar"
        : metrics.length === 1 &&
            d.from &&
            d.from === d.to &&
            filters.length &&
            !/\blista\b/.test(q)
          ? "ultimo"
          : "listar";
  return target(
    c,
    plan(
      entry.project,
      entry.id,
      d,
      op,
      metrics.length === 1 ? metrics[0] : -1,
      filters
    )
  );
}
