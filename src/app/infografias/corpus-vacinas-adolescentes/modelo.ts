export const articlePath =
  "/2026/10/09/sem-alarido-em-setembro-de-2021-houve-logo-12-adolescentes-internados-com-efeitos-adversos-das-vacinas-covid";
export const chartPath = "/infografias/corpus-vacinas-adolescentes";
export const views = [
  {
    slug: "distribuicao",
    title: "Quem chegou aos hospitais e em que anos?",
    lead: "Os grupos etários entre 2021 e 2024 e a evolução anual desde 2016.",
  },
  {
    slug: "idade-e-sexo",
    title: "Como se distribuem os internamentos por idade e sexo?",
    lead: "Da infância aos maiores de 80 anos, nos episódios com alta entre 2021 e 2024.",
  },
  {
    slug: "setembro",
    title: "O que distingue Setembro dos outros meses de 2021?",
    lead: "Adolescentes dos 12 aos 17 anos. O mês de entrada e o mês de alta contam histórias ligeiramente diferentes.",
  },
  {
    slug: "diagnosticos",
    title: "Que diagnóstico levou ao internamento?",
    lead: "Diagnósticos principais nos episódios com registo de efeito adverso de vacina vírica, de 2021 a 2024.",
  },
  {
    slug: "hospitais",
    title: "Em que hospitais ficaram registados os episódios?",
    lead: "Instituições com pelo menos cinco episódios no critério seleccionado, entre 2021 e 2024.",
  },
] as const;
export type View = (typeof views)[number];
export type Panel = {
  label: string;
  data: { label: string; values: number[][] }[];
  columns: string[];
  total: number[];
  note: string;
};
