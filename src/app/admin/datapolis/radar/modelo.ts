export const stages = [
  "Nova",
  "Investigar",
  "Em curso",
  "Arquivar",
  "Descartar",
  "Publicado",
] as const;
export type Stage = (typeof stages)[number];
export const types = [
  "Variação anormal",
  "Recorde",
  "Despesa pública",
  "Concentração",
  "Contradição",
  "Revisão retroactiva",
  "Supressão",
  "Interesses cruzados",
  "Decisão administrativa",
  "Atraso",
  "Outro",
] as const;
export type Rule = {
  alert: boolean;
  pitch: boolean;
  draft: boolean;
  minimum: number;
};
export type Settings = {
  enabled: boolean;
  email: boolean;
  urgent: boolean;
  daily: boolean;
  hour: number;
  cross: boolean;
  revisions: boolean;
  pitch: boolean;
  draft: boolean;
  learn: boolean;
  rules: Record<string, Rule>;
};
export type Story = {
  key: string;
  slug: string;
  related: string[];
  kind: (typeof types)[number];
  headline: string;
  facts: string;
  context: string;
  limits: string;
  next: string;
  links: string[];
  period: string;
  observed: string;
  basis?: "edition" | "comparison";
  edition: string;
  scores: number[];
  short?: string;
  lead?: string;
  article?: string;
  graphics?: string;
};
export type Brief = { days: 7 | 14; min: number; max: number };
export type Assessment = {
  verdict: "Investigar" | "Confirmar" | "Sem matéria";
  reason: string;
  check: string;
  links: string[];
  at: string;
};
export type Item = Story & {
  assessment?: Assessment;
  id: string;
  stage: Stage;
  at: string;
  score: number;
  adjustment: number;
  requested?: string;
  brief?: Brief;
  corroboration?: string;
  sent?: string;
  delivery?: string;
  reviewed?: string;
};
export type Radar = {
  snapshots?: Record<
    string,
    { day: string; packed: string; deferred?: Story[] }
  >;
  scan?: {
    report?: Record<string, string>;
    details?: Record<
      string,
      {
        scope: string;
        series: number;
        signals: number;
        added: number;
        dated: number;
      }
    >;
    days: 7 | 14;
    at: string;
    checked: number;
    gaps: string[];
    added: number;
    reviewed?: string;
  };
  selectionMode?: boolean;
  version: number;
  settings: Settings;
  items: Item[];
  seen: string[];
  digest?: string;
  dispatch?: { id: string; ids: string[]; at: string; daily: boolean };
};
export const criteria = [
  "Interesse público",
  "Dimensão da mudança",
  "Novidade",
  "Qualidade da prova",
  "Potencial de investigação",
];
export function defaults(slugs: string[]): Settings {
  const rules: Record<string, Rule> = {};
  for (const slug of slugs) {
    if (slug === "corpus") continue;
    const alert = true;
    rules[slug] = {
      alert,
      pitch: alert,
      draft: true,
      minimum: 75,
    };
  }
  return {
    enabled: true,
    email: true,
    urgent: true,
    daily: true,
    hour: 8,
    cross: true,
    revisions: true,
    pitch: true,
    draft: true,
    learn: true,
    rules,
  };
}
