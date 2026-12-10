import type { ComponentType } from "react";
import { adolescentVaccineViews } from "@/app/infografias/corpus-vacinas-adolescentes/registo";
import { covidHospitalViews } from "@/app/infografias/corpus-covid-hospitais/registo";
import { youthViews } from "@/app/infografias/corpus-ideacao-jovens/registo";
import { vaccinationViews } from "@/app/infografias/corpus-vacinas/registo";

/**
 * Registo das infografias: peças interactivas que pertencem a uma notícia.
 *
 * Cada entrada liga um slug ao componente que a desenha. O artigo no
 * WordPress inclui um bloco HTML com `<div data-infografia="<slug>"></div>`
 * e o parser (src/utils/wpParsing.ts) substitui-o por esse componente, no
 * meio do texto. A mesma peça tem uma página própria em
 * /infografias/<slug>, construída em src/app/infografias/<slug>/page.tsx.
 *
 * O componente é importado de forma preguiçosa para que o código e os dados
 * de uma infografia só sejam carregados pelos artigos que a usam.
 */
export interface Infografia {
  /** Nome da peça, para acessibilidade e para a página própria. */
  title: string;
  load: () => Promise<{ default: ComponentType }>;
}

export const INFOGRAFIAS: Record<string, Infografia> = {
  ...adolescentVaccineViews,
  ...covidHospitalViews,
  ...youthViews,
  ...vaccinationViews,
  "patrimonio-religioso": {
    title: "Património religioso atingido, 2022–2026",
    load: () => import("@/app/infografias/patrimonio-religioso/_components/Infografia"),
  },
  "corpus-2024-volume": {
    title: "Quantos internamentos houve na sua idade?",
    load: () => import("@/app/infografias/corpus-2024-volume/_components/Infografia"),
  },
  "corpus-2024-infancia": {
    title: "Da bronquiolite às afecções do apêndice",
    load: () => import("@/app/infografias/corpus-2024-infancia/_components/Infografia"),
  },
  "corpus-2024-maternidade": {
    title: "Quanto pesa a maternidade em cada idade?",
    load: () => import("@/app/infografias/corpus-2024-maternidade/_components/Infografia"),
  },
  "corpus-2024-diagnosticos": {
    title: "Que diagnóstico fica em primeiro lugar?",
    load: () => import("@/app/infografias/corpus-2024-diagnosticos/_components/Infografia"),
  },
  "corpus-2024-reforma": {
    title: "O que muda no hospital entre os 60 e os 75 anos?",
    load: () => import("@/app/infografias/corpus-2024-reforma/_components/Infografia"),
  },
  "corpus-2024-velhice": {
    title: "Quando a pneumonia volta a disputar o primeiro lugar",
    load: () => import("@/app/infografias/corpus-2024-velhice/_components/Infografia"),
  },
  "corpus-2024-longevidade": {
    title: "O que leva os mais velhos ao hospital?",
    load: () => import("@/app/infografias/corpus-2024-longevidade/_components/Infografia"),
  },
  "corpus-2024-friso": {
    title: "Dos primeiros dias até aos 109 anos",
    load: () => import("@/app/infografias/corpus-2024-friso/_components/Infografia"),
  },
};

export function getInfografia(slug: string): Infografia | null {
  return INFOGRAFIAS[slug] ?? null;
}
