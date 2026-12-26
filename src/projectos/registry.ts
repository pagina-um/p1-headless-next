import type { Metadata } from "next";

/**
 * Registo dos projectos especiais do Página UM.
 *
 * Um projecto especial é uma secção autónoma do site (um arquivo, um
 * observatório, uma base de dados) que vive em `src/app/projectos/<slug>/`.
 * Esta lista é a única fonte de verdade para o que aparece em
 * `/datapolis`, no bloco da homepage e na faixa de destaque do topo
 * (ver `src/config/destaques.ts`).
 *
 * Projectos alojados fora do site (como o Corpus) entram aqui com `href`.
 */

export const PROJECTO_ICONS = [
  "activity",
  "archive",
  "scale",
  "landmark",
  "gavel",
  "database",
  "map",
  "book-open",
  "users",
  "bar-chart",
  "file-search",
] as const;

export type ProjectoIconName = (typeof PROJECTO_ICONS)[number];

export const SECCOES_PROJECTOS = {
  multitematico: {
    title: "Multitemático",
    description: "Explore séries históricas, publicações, inquéritos e indicadores estatísticos sobre Portugal, organizados por tema e território.",
  },
  saude: {
    title: "Saúde",
    description: "Consulte os ensaios clínicos e os seus promotores, as suspeitas de reacções adversas a medicamentos, os internamentos, as urgências do SNS e a mortalidade em Portugal.",
  },
  justica: {
    title: "Justiça & Segurança",
    description: "Consulte processos judiciais e administrativos e decisões dos tribunais. Explore a evolução da criminalidade em Portugal e compare os dados por concelho.",
  },
  transparencia: {
    title: "Transparência",
    description: "Consulte os pareceres da CADA sobre o acesso a documentos administrativos. Conheça os grupos que consolidam as contas das empresas com contratos públicos e descubra quem financia e quem recebe os apoios declarados ao INFARMED.",
  },
  politica: {
    title: "Política",
    description: "Conheça os governantes e as suas redes, consulte os programas de governo e acompanhe o trabalho dos deputados e a linguagem dos debates parlamentares.",
  },
  "economia-financas": {
    title: "Economia & Finanças",
    description: "Explore a história da economia portuguesa, acompanhe a execução do Orçamento do Estado e pesquise fundos europeus, benefícios fiscais e subvenções por entidade. Descubra quem recebeu bens públicos e consulte os contratos das festas de Natal e de passagem de ano.",
  },
  comunicacao: {
    title: "Comunicação",
    description: "Explore as ocorrências que afectam a liberdade de imprensa em Portugal, a propriedade dos órgãos de comunicação social, as parcerias com a indústria farmacêutica e as decisões da ERC.",
  },
  populacao: {
    title: "População",
    description: "Explore a evolução da população em Portugal por concelho, distrito e região, dos primeiros recenseamentos às estimativas mais recentes do INE.",
  },
  desporto: {
    title: "Desporto",
    description: "Explore a história do futebol em Portugal e no mundo e consulte as contas das sociedades anónimas desportivas portuguesas.",
  },
  educacao: {
    title: "Educação",
    description: "Compare os percursos e os resultados das escolas de Portugal continental. No ensino superior, explore as condições de acesso aos cursos e o percurso dos alunos após a entrada.",
  },
  ambiente: {
    title: "Ambiente",
    description: "Consulte a qualidade da água da torneira, os incêndios rurais, as emissões industriais e as concessões mineiras. Conheça as contas das associações de ambiente e os apoios públicos que recebem.",
  },
  cultura: {
    title: "Cultura",
    description: "Arquivos e bases de dados sobre a criação artística, o seu financiamento e os públicos da cultura em Portugal.",
  },
} as const;

export interface Projecto {
  /** Segmento do URL: /projectos/<slug>. Só letras minúsculas, números e hífens. */
  slug: string;
  /** Nome do projecto, tal como aparece no título da página. */
  title: string;
  /** Uma linha curta por baixo do nome (lema ou subtítulo). */
  kicker: string;
  /** Uma ou duas frases para cartões, metadados e partilhas. */
  description: string;
  icon: ProjectoIconName;
  /** Cor de destaque do projecto e a sua variante escura, em hexadecimal. */
  color: string;
  colorDark: string;
  /** Data de publicação, AAAA-MM-DD. */
  publishedAt: string;
  /** Quem assina o projecto, quando não é só o Página UM. */
  credits?: string;
  /** Projectos alojados fora do site. Quando ausente, o URL é /projectos/<slug>. */
  href?: string;
  seccao?: keyof typeof SECCOES_PROJECTOS;
  /** Optional internal route prefix for projects with a specific public URL. */
  routeBase?: "/projecto" | "/projectos";
}

// Within a section, registry order determines the order shown to readers.
export const PROJECTOS: Projecto[] = [
  {
    slug: "memoria-estatistica-portugal",
    seccao: "multitematico",
    title: "Memória Estatística de Portugal",
    kicker: "Séries históricas do Instituto Nacional de Estatística",
    description: "Explore séries históricas, publicações e inquéritos do Instituto Nacional de Estatística. Consulte os indicadores por tema e território e compare a evolução ao longo do tempo.",
    icon: "database",
    color: "#225C49",
    colorDark: "#143D32",
    publishedAt: "2026-12-13",
    credits: "PÁGINA UM",
  },
  {
    slug: "pareceres-cada",
    seccao: "transparencia",
    title: "Pareceres da CADA",
    kicker: "Acesso aos documentos administrativos",
    description: "Pesquise os pareceres da Comissão de Acesso aos Documentos Administrativos desde 1995. Consulte as queixas e os pedidos de consulta por tema, ano e entidade e compare as instituições mais visadas.",
    icon: "file-search",
    color: "#006551",
    colorDark: "#093F36",
    publishedAt: "2026-12-12",
    credits: "PÁGINA UM",
  },
  {
    slug: "os-interesses-do-poder",
    seccao: "transparencia",
    title: "Os Interesses do Poder",
    kicker: "Declarações e registos de interesses",
    description: "Compare a primeira e a última declaração de cada titular. Consulte os cargos, as sociedades e os serviços declarados e veja o que mudou em cada substituição.",
    icon: "database",
    color: "#005546",
    colorDark: "#003D35",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "quem-manda-nas-empresas",
    seccao: "transparencia",
    title: "Quem manda nas empresas?",
    kicker: "Empresas-mãe e contratação pública",
    description: "Pesquise por nome ou NIPC. Descubra que empresas consolidam as contas das entidades em Portugal, em que países têm sede e quais as sociedades com contratos públicos.",
    icon: "database",
    color: "#066F63",
    colorDark: "#073B35",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "saude-as-claras",
    seccao: "transparencia",
    title: "Saúde às Claras",
    kicker: "Quem financia e quem recebe na saúde?",
    description: "Pesquise os apoios declarados ao INFARMED por beneficiário, financiador e ano. Consulte os montantes, as declarações de origem e as grafias reunidas em cada ficha.",
    icon: "activity",
    color: "#205952",
    colorDark: "#143D36",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-do-futebol",
    seccao: "desporto",
    title: "Atlas do Futebol",
    kicker: "Das distritais às competições internacionais",
    description: "Consulte resultados por jornada, marcadores e classificações de clubes e selecções. Compare o histórico de duas equipas e descubra o palmarés de cada clube.",
    icon: "map",
    color: "#17665F",
    colorDark: "#124842",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "sad-em-contas",
    seccao: "desporto",
    title: "SAD em Contas",
    kicker: "As contas do futebol português",
    description: "Compare resultados, dívidas e capital próprio das sociedades anónimas desportivas de futebol. Consulte as fontes e os sinais de risco financeiro por exercício.",
    icon: "bar-chart",
    color: "#21633F",
    colorDark: "#173E2C",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "escolas-em-contexto",
    seccao: "educacao",
    title: "Escolas em Contexto",
    kicker: "Percursos e resultados escolares",
    description: "Compare escolas, consulte as notas internas e acompanhe a evolução das taxas de conclusão. O Índice de Conclusão em Contexto compara os resultados de cada escola com os de alunos de perfil semelhante.",
    icon: "book-open",
    color: "#24644E",
    colorDark: "#153F37",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-dos-cursos-superiores",
    seccao: "educacao",
    title: "Atlas dos Cursos Superiores",
    kicker: "Acesso e percurso no ensino superior",
    description: "Compare as vagas, a procura e a nota do último colocado no mesmo curso em diferentes instituições. Consulte também a proporção de alunos que continuam no curso um ano depois.",
    icon: "book-open",
    color: "#61477E",
    colorDark: "#39294C",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "memoria-economica-portugal",
    seccao: "economia-financas",
    title: "Memória Económica de Portugal",
    kicker: "As séries longas da economia portuguesa",
    description: "Explore a produção, o investimento, os preços, a banca, as contas públicas e as relações com o exterior. Compare o PIB total e por habitante e acompanhe o poder de compra dos salários.",
    icon: "bar-chart",
    color: "#216083",
    colorDark: "#173F56",
    publishedAt: "2026-12-14",
    credits: "PÁGINA UM",
  },
  {
    slug: "estado-em-contas",
    seccao: "economia-financas",
    title: "Estado em Contas",
    kicker: "O dinheiro público, da previsão à despesa efectiva.",
    description: "Compare as dotações e os pagamentos de cada organismo, acompanhe a execução mensal e consulte os mapas oficiais que sustentam cada valor.",
    icon: "bar-chart",
    color: "#21633F",
    colorDark: "#173E2C",
    publishedAt: "2026-12-08",
    credits: "PÁGINA UM",
  },
  {
    slug: "beneficios-fiscais-portugal",
    seccao: "economia-financas",
    title: "Benefícios Fiscais em Portugal",
    kicker: "Quem beneficia, de quê e durante quanto tempo?",
    description: "Pesquise por nome ou NIF nas listas da Autoridade Tributária. Consulte os montantes por imposto e incentivo e descubra quem entrou, saiu ou permaneceu nas listas de 2010 a 2025.",
    icon: "file-search",
    color: "#31566A",
    colorDark: "#19394A",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "municipios-em-contas",
    seccao: "economia-financas",
    title: "Municípios em Contas",
    kicker: "Finanças locais",
    description: "Quanto cobra e quanto gasta a sua câmara? Explore as contas dos 308 municípios, compare a dívida entre concelhos e veja nos mapas como evoluiu ao longo dos anos.",
    icon: "landmark",
    color: "#006E69",
    colorDark: "#073E42",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "quem-vive-dos-fundos-europeus",
    seccao: "economia-financas",
    title: "Quem vive dos fundos europeus?",
    kicker: "Do financiamento europeu à contratação de fornecedores",
    description: "Pesquise por nome ou NIPC, compare os apoios do PRR, do Portugal 2030 e do FAMI 2030 e siga os contratos públicos do PRR até aos fornecedores.",
    icon: "bar-chart",
    color: "#1556B6",
    colorDark: "#0A2859",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-dos-apoios-publicos",
    seccao: "economia-financas",
    title: "Atlas dos Apoios Públicos",
    kicker: "Quem atribui e quem recebe as subvenções públicas?",
    description: "Pesquise as subvenções por ano, entidade concedente e beneficiário. Compare os montantes por categoria e consulte a fonte de cada registo nas listagens da Inspecção-Geral de Finanças.",
    icon: "database",
    color: "#326448",
    colorDark: "#173D2A",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "liberdade-de-imprensa",
    seccao: "comunicacao",
    title: "Liberdade de Imprensa em Portugal",
    kicker: "Obstáculos ao exercício do jornalismo",
    description:
      "Pesquise recusas de acesso a documentos, agressões e processos judiciais por jornalista, órgão afectado ou agente indicado. Consulte a evolução anual e as fontes de cada ocorrência.",
    icon: "file-search",
    color: "#235676",
    colorDark: "#15344C",
    publishedAt: "2026-12-19",
    credits: "PÁGINA UM",
  },
  {
    slug: "observatorio-integridade-cientifica",
    seccao: "transparencia",
    title: "Observatório da Integridade Científica",
    kicker: "Quem publica, quem cita, quem avalia e quem financia a ciência portuguesa?",
    description: "Explore as publicações com ligação a Portugal, as redes de co-autoria e os avisos de retracção. Consulte a origem e a cobertura dos dados de cada edição.",
    icon: "file-search",
    color: "#1359D9",
    colorDark: "#102B56",
    publishedAt: "2026-12-26",
    credits: "PÁGINA UM",
    href: "https://datapolis-oic.pav-1969.chatgpt.site",
  },
  {
    slug: "farmaceuticas-imprensa",
    seccao: "comunicacao",
    title: "Farmacêuticas & Imprensa",
    kicker: "Quem financia a informação sobre saúde?",
    description:
      "Descubra as ligações entre farmacêuticas, órgãos de comunicação e jornalistas desde 2016. Consulte podcasts, campanhas, debates, prémios e acções de media training, com os intervenientes e as fontes de cada iniciativa.",
    icon: "file-search",
    color: "#086968",
    colorDark: "#102E44",
    publishedAt: "2026-12-26",
    credits: "PÁGINA UM",
  },
  {
    slug: "transparencia-dos-media",
    seccao: "comunicacao",
    title: "Transparência dos Media",
    kicker: "Propriedade e financiamento dos media",
    description:
      "Pesquise órgãos de comunicação social, proprietários e responsáveis editoriais. Consulte as participações e as contas anuais declaradas à ERC.",
    icon: "database",
    color: "#24445C",
    colorDark: "#14293C",
    publishedAt: "2026-12-08",
    credits: "PÁGINA UM",
  },
  {
    slug: "deliberacoes-erc",
    seccao: "comunicacao",
    title: "Arquivo das Deliberações da ERC",
    kicker: "Regulação dos media",
    description:
      "Pesquise as decisões da Entidade Reguladora para a Comunicação Social por ano, órgão, matéria ou sentido da decisão. Cada ficha reúne a síntese e o documento original.",
    icon: "file-search",
    color: "#31566F",
    colorDark: "#203B50",
    publishedAt: "2026-12-08",
    credits: "PÁGINA UM",
  },
  {
    slug: "corpus",
    seccao: "saude",
    title: "Corpus",
    kicker: "Observatório de dados em saúde",
    description:
      "Registos de internamentos hospitalares em Portugal, abertos ao escrutínio público depois de uma longa batalha judicial.",
    icon: "activity",
    color: "#009588",
    colorDark: "#00786e",
    publishedAt: "2025-11-18",
  },
  {
    slug: "atlas-dos-internamentos",
    seccao: "saude",
    title: "Atlas dos Internamentos",
    kicker: "Diagnósticos nos hospitais do SNS",
    description:
      "Que doenças levam os doentes aos hospitais do SNS? Consulte os dados do CORPUS por diagnóstico e por unidade, de 2000 a 2024. Compare o número de internamentos com o de doentes internados em cada ano.",
    icon: "bar-chart",
    color: "#345D68",
    colorDark: "#203F49",
    publishedAt: "2026-12-10",
    credits: "PÁGINA UM · CORPUS",
  },
  {
    slug: "observatorio-das-urgencias",
    seccao: "saude",
    title: "Observatório das Urgências",
    kicker: "Urgências hospitalares do SNS",
    description:
      "Consulte a afluência e os tempos de espera por hospital, compare os serviços de urgência e acompanhe os relatórios diários e o arquivo de alertas.",
    icon: "activity",
    color: "#245BA7",
    colorDark: "#173755",
    publishedAt: "2026-12-08",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-da-mortalidade",
    seccao: "saude",
    title: "Atlas da Mortalidade",
    kicker: "Óbitos, taxas de mortalidade e alertas",
    description:
      "Compare os óbitos em Portugal com a média dos cinco anos anteriores. Explore a mortalidade por território e grupo etário, consulte as taxas e os alertas estatísticos e acompanhe a evolução na Europa.",
    icon: "map",
    color: "#24654A",
    colorDark: "#113F36",
    publishedAt: "2026-12-13",
    credits: "PÁGINA UM",
  },
  {
    slug: "ensaios-clinicos-portugal",
    seccao: "saude",
    title: "Quem financia a investigação clínica?",
    kicker: "Ensaios clínicos com centros em Portugal",
    description:
      "Identifique os promotores dos ensaios clínicos, quem declarou apoio financeiro ou material e quais os estudos concluídos com resultados disponíveis no ClinicalTrials.gov.",
    icon: "activity",
    color: "#6338BE",
    colorDark: "#291957",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "observatorio-de-farmacovigilancia",
    seccao: "saude",
    title: "Observatório de Farmacovigilância",
    kicker: "Suspeitas de reacções adversas a medicamentos",
    description:
      "Pesquise medicamentos e substâncias activas no EudraVigilance. Consulte as reacções descritas em cada notificação e acompanhe as séries anuais da Agência Europeia de Medicamentos e do Infarmed.",
    icon: "file-search",
    color: "#45667D",
    colorDark: "#293E52",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-demografico",
    seccao: "populacao",
    title: "Atlas Demográfico de Portugal",
    kicker: "População e território",
    description:
      "Quantas pessoas viviam no seu concelho? Compare a população, os nascimentos, os óbitos e as migrações em Portugal. As séries anuais juntam-se aos censos desde 1864 e a levantamentos históricos anteriores.",
    icon: "map",
    color: "#37644F",
    colorDark: "#183C34",
    publishedAt: "2026-12-08",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-imigracao",
    seccao: "populacao",
    title: "Atlas da Imigração em Portugal",
    kicker: "Imigração, território e trabalho",
    description:
      "Consulte as fichas dos 308 concelhos e das nacionalidades. Explore as séries de residência, trabalho, Segurança Social, asilo e financiamento público.",
    icon: "users",
    color: "#364F91",
    colorDark: "#25385D",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "caderno-parlamentar",
    seccao: "politica",
    title: "Caderno Parlamentar",
    kicker: "Índice de Desempenho Parlamentar",
    description:
      "Consulte a classificação dos deputados em funções, o trabalho de cada um e os registos de plenário e de comissões da Assembleia da República.",
    icon: "landmark",
    color: "#28613F",
    colorDark: "#1B462E",
    publishedAt: "2026-12-04",
    credits: "PÁGINA UM",
  },
  {
    slug: "fora-de-ordem",
    seccao: "politica",
    title: "Fora de Ordem",
    kicker: "Linguagem de confronto nos plenários",
    description:
      "Quem disse o quê e a quem? Pesquise insultos, acusações e outras expressões de confronto desde a Constituinte. Compare deputados e partidos por ano civil ou legislatura e consulte os Diários.",
    icon: "book-open",
    color: "#315781",
    colorDark: "#193859",
    publishedAt: "2026-12-17",
    credits: "PÁGINA UM",
  },
  {
    slug: "governantes-e-as-suas-redes",
    seccao: "politica",
    title: "Governantes e as suas redes",
    kicker: "Governos e percursos profissionais desde 1974",
    description:
      "Quem passou pelos governos portugueses desde 1974? Consulte as fichas dos governantes, cruze os seus percursos e descubra as empresas e instituições que têm em comum.",
    icon: "users",
    color: "#2B5265",
    colorDark: "#172A3D",
    publishedAt: "2026-12-17",
    credits: "PÁGINA UM",
  },
  {
    slug: "palavra-de-governo",
    seccao: "politica",
    title: "Palavra de Governo",
    kicker: "Programas dos Governos Constitucionais desde 1976",
    description:
      "O que prometeram os governos e o que fizeram? Pesquise as medidas por sector, consulte os diplomas e veja que provas de execução foram encontradas. A revisão está em curso.",
    icon: "file-search",
    color: "#1256A2",
    colorDark: "#142E49",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "patrimonio-publico-doado",
    seccao: "economia-financas",
    title: "Património Público Doado",
    kicker: "Que bens públicos foram doados e a quem?",
    description: "Pesquise as doações declaradas à Inspecção-Geral de Finanças desde 2013. Consulte o doador, o beneficiário, o valor estimado e a finalidade de cada registo.",
    icon: "archive",
    color: "#28604A",
    colorDark: "#153A31",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "o-estado-compra",
    seccao: "economia-financas",
    title: "O Estado Compra",
    kicker: "Quem compra, a quem compra, quanto paga e como contrata.",
    description:
      "Pesquise os contratos publicados no Portal BASE por entidade, fornecedor, concelho ou procedimento. Compare os montantes e consulte as modificações e os documentos de origem.",
    icon: "landmark",
    color: "#1656A6",
    colorDark: "#123951",
    publishedAt: "2026-12-16",
    credits: "PÁGINA UM",
  },
  {
    slug: "empresas-em-rede",
    seccao: "economia-financas",
    title: "Empresas em Rede",
    kicker: "Quem são os sócios, quem gere e quem contrata com o Estado.",
    description:
      "Pesquise empresas por NIPC ou nome, consulte os actos societários documentados e explore as ligações a sócios, gerentes e entidades públicas. A cobertura do registo comercial é parcial.",
    icon: "users",
    color: "#007C75",
    colorDark: "#0D2B4A",
    publishedAt: "2026-12-16",
    credits: "PÁGINA UM",
  },
  {
    slug: "natal-em-contas",
    seccao: "economia-financas",
    routeBase: "/projectos",
    title: "Natal em Contas",
    kicker: "Contratação pública do Natal e da passagem de ano",
    description:
      "Quanto foi contratado para as festas de 2026/27? Pesquise por concelho, procedimento ou temática e consulte os documentos que sustentam cada valor.",
    icon: "bar-chart",
    color: "#7043AC",
    colorDark: "#4E2D7C",
    publishedAt: "2026-12-03",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-da-jurisprudencia",
    seccao: "justica",
    title: "Atlas da Jurisprudência",
    kicker: "Acórdãos e magistrados dos tribunais portugueses",
    description: "Pesquise decisões de 12 tribunais por tema, processo ou magistrado. Distinga as relatorias das outras participações e consulte os documentos originais. Uma acusação não prova a culpa.",
    icon: "gavel",
    color: "#17677A",
    colorDark: "#123E50",
    publishedAt: "2026-12-15",
    credits: "PÁGINA UM",
  },
  {
    slug: "tribunal-de-contas",
    seccao: "justica",
    title: "Tribunal de Contas",
    kicker: "Fiscalização do dinheiro público",
    description: "Pesquise acórdãos, sentenças, decisões e relatórios por instituição, sector, juiz ou desfecho. Acompanhe as novidades e consulte os documentos originais.",
    icon: "landmark",
    color: "#415984",
    colorDark: "#25395E",
    publishedAt: "2026-12-15",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-da-seguranca",
    seccao: "justica",
    title: "Atlas da Segurança",
    kicker: "Segurança interna em Portugal",
    description: "Compare a evolução dos crimes registados por concelho, por mil habitantes e por quilómetro quadrado. Consulte também as séries sobre vítimas, justiça penal, polícias e protecção civil.",
    icon: "map",
    color: "#286449",
    colorDark: "#173C31",
    publishedAt: "2026-12-10",
    credits: "PÁGINA UM",
  },
  {
    slug: "casos-de-politica",
    seccao: "justica",
    title: "Casos de Política",
    kicker: "Políticos, processos e decisões da Justiça",
    description:
      "Um arquivo de casos judiciais da democracia portuguesa, com fontes, percursos políticos e desfechos documentados.",
    icon: "scale",
    color: "#2563EB",
    colorDark: "#1E40AF",
    publishedAt: "2026-11-20",
    credits: "PÁGINA UM E CONTRAPROVA",
    routeBase: "/projecto",
  },
  {
    slug: "mapa-das-emissoes-industriais",
    seccao: "ambiente",
    title: "Mapa das Emissões Industriais",
    kicker: "Emissões e transferências de poluentes em Portugal",
    description: "Pesquise uma instalação ou um concelho. Consulte as quantidades anuais de cada poluente declaradas para o ar, a água e o solo, bem como as transferências em águas residuais, desde 2007.",
    icon: "map",
    color: "#496B40",
    colorDark: "#2B4826",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "portugal-mineiro",
    seccao: "ambiente",
    title: "Portugal Mineiro",
    kicker: "Atlas das concessões e dos contratos mineiros",
    description: "Sobreponha a carta das concessões de 1836 a 1992 aos direitos mineiros em vigor em Portugal continental. Pesquise por concelho, substância ou titular e consulte os contratos da DGEG.",
    icon: "map",
    color: "#16554E",
    colorDark: "#102E31",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-associacoes-ambiente",
    seccao: "ambiente",
    title: "Atlas das Associações de Ambiente",
    kicker: "Quem defende o ambiente em Portugal?",
    description: "Pesquise as associações de ambiente, consulte as contas por exercício e identifique as subvenções públicas que receberam. Cada ficha reúne órgãos sociais, documentos e arquivo de imprensa.",
    icon: "users",
    color: "#286449",
    colorDark: "#163E33",
    publishedAt: "2026-12-10",
    credits: "PÁGINA UM",
  },
  {
    slug: "a-agua-que-bebemos",
    seccao: "ambiente",
    title: "A Água que Bebemos",
    kicker: "Qual é a qualidade da água da torneira no seu concelho?",
    description: "Compare os resultados anuais desde 2002. Consulte os controlos por zona de abastecimento e cruze os dados da ERSAR com as entidades gestoras, os autarcas e as emissões industriais.",
    icon: "map",
    color: "#0867C6",
    colorDark: "#063866",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "atlas-incendios-rurais",
    seccao: "ambiente",
    title: "Atlas dos Incêndios Rurais",
    kicker: "Onde começaram os incêndios e quanto ardeu desde 1980?",
    description: "Compare a área ardida e o número de ocorrências em Portugal continental por distrito, concelho ou freguesia. Escolha um período, consulte os mapas e acompanhe a evolução anual com médias móveis de 10 e 15 anos.",
    icon: "map",
    color: "#326658",
    colorDark: "#1C433B",
    publishedAt: "2026-12-20",
    credits: "PÁGINA UM",
  },
  {
    slug: "cinema-portugues-em-contas",
    seccao: "cultura",
    title: "Cinema Português em Contas",
    kicker: "Apoios públicos e bilheteira",
    description: "Pesquise filmes portugueses estreados desde 1975. Consulte a produtora, os apoios documentados, os espectadores e a receita nas salas portuguesas.",
    icon: "archive",
    color: "#684469",
    colorDark: "#432C46",
    publishedAt: "2026-12-09",
    credits: "PÁGINA UM",
  },
];

export function getProjecto(slug: string): Projecto {
  const projecto = PROJECTOS.find((p) => p.slug === slug);
  if (!projecto) {
    throw new Error(
      `Projecto "${slug}" não existe em src/projectos/registry.ts. Adicione-o à lista PROJECTOS.`
    );
  }
  return projecto;
}

export function projectoHref(projecto: Projecto): string {
  if (projecto.href) return projecto.href;
  if (projecto.routeBase) return `${projecto.routeBase}/${projecto.slug}`;
  if (projecto.seccao) return `/projectos/${projecto.seccao}/${projecto.slug}`;
  return `/projectos/${projecto.slug}`;
}

/** Projectos alojados neste site, mais recentes primeiro. */
export function projectosInternos(): Projecto[] {
  return PROJECTOS.filter((p) => !p.href).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );
}

/** Metadados para `export const metadata` na página de um projecto. */
export function projectoMetadata(slug: string): Metadata {
  const projecto = getProjecto(slug);
  const title = `${projecto.title} | Página UM`;
  return {
    title,
    description: projecto.description,
    openGraph: {
      title,
      description: projecto.description,
      type: "website",
      locale: "pt_PT",
    },
  };
}
