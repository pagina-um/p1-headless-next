import {
  Activity,
  Ambulance,
  BadgePercent,
  BarChart3,
  Bed,
  BookOpen,
  BookOpenCheck,
  Building2,
  Calculator,
  Clapperboard,
  Drama,
  Droplets,
  Euro,
  Eye,
  Factory,
  Feather,
  FileSearch,
  Files,
  Flame,
  FolderSearch,
  Gavel,
  Gift,
  Globe2,
  GraduationCap,
  HandCoins,
  HeartPulse,
  Hourglass,
  KeyRound,
  Landmark,
  Layers3,
  LayoutGrid,
  Leaf,
  MessagesSquare,
  Microscope,
  Network,
  Pickaxe,
  PieChart,
  Pill,
  Radio,
  RadioTower,
  Receipt,
  Scale,
  School,
  ScrollText,
  ShieldCheck,
  Shirt,
  ShoppingCart,
  Sprout,
  TrendingUp,
  Trophy,
  Users,
  UsersRound,
  Wallet,
  Waypoints,
  type LucideIcon,
} from "lucide-react";

// Catalogue artwork only. Slugs keep each mark stable as readers filter or
// search. The registry still owns the content, order, routes and site branding.
type SectionMark = [icon: LucideIcon, accent: string];
type ProjectMark = [...SectionMark, tint: string];

const sections: Record<string, SectionMark> = {
  "": [LayoutGrid, "#292524"],
  multitematico: [Layers3, "#365694"],
  saude: [HeartPulse, "#a83260"],
  justica: [Scale, "#604396"],
  transparencia: [Eye, "#006c77"],
  politica: [Landmark, "#375080"],
  "economia-financas": [Wallet, "#226347"],
  comunicacao: [Radio, "#a64c27"],
  populacao: [Users, "#4a5297"],
  desporto: [Trophy, "#176352"],
  educacao: [GraduationCap, "#384da0"],
  ambiente: [Leaf, "#3b6a24"],
  cultura: [Drama, "#8d3767"],
};

export function sectionMark(id: string) {
  return sections[id] ?? sections[""];
}

export const projectMarks: Partial<Record<string, ProjectMark>> = {
  "memoria-estatistica-portugal": [BarChart3, "#345ac2", "#e0e9ff"],

  corpus: [Activity, "#00786e", "#d4f3ec"],
  "atlas-dos-internamentos": [Bed, "#2467b5", "#daecff"],
  "observatorio-das-urgencias": [Ambulance, "#c34449", "#ffe1de"],
  "atlas-da-mortalidade": [Hourglass, "#7251ac", "#ebe3fb"],
  "farmaceuticas-imprensa": [FileSearch, "#086968", "#d4f1ed"],
  "ensaios-clinicos-portugal": [Microscope, "#087a95", "#d4f1f8"],
  "observatorio-de-farmacovigilancia": [Pill, "#b03e78", "#fce0ef"],

  "atlas-da-jurisprudencia": [Gavel, "#6746ad", "#e9e1ff"],
  "tribunal-de-contas": [Calculator, "#19658b", "#dceffa"],
  "atlas-da-seguranca": [ShieldCheck, "#287259", "#d9f0e2"],
  "casos-de-politica": [FolderSearch, "#a0502f", "#ffe6d7"],

  "pareceres-cada": [FileSearch, "#007662", "#d5f3e7"],
  "os-interesses-do-poder": [Eye, "#005546", "#d9f1e7"],
  "quem-manda-nas-empresas": [Building2, "#445ca8", "#e1e7fc"],
  "saude-as-claras": [HeartPulse, "#205952", "#e0f0eb"],

  "caderno-parlamentar": [BookOpen, "#305ba0", "#deeaff"],
  "fora-de-ordem": [MessagesSquare, "#aa3b65", "#fce1eb"],
  "governantes-e-as-suas-redes": [Network, "#7647a5", "#eee1fb"],
  "palavra-de-governo": [ScrollText, "#187278", "#d9f1f1"],

  "memoria-economica-portugal": [TrendingUp, "#16688f", "#d9eef9"],
  "estado-em-contas": [PieChart, "#25704e", "#d9f2e4"],
  "beneficios-fiscais-portugal": [BadgePercent, "#98477d", "#f7e1f3"],
  "municipios-em-contas": [Landmark, "#006e69", "#d4f1eb"],
  "quem-vive-dos-fundos-europeus": [Euro, "#3454b7", "#dfe7ff"],
  "atlas-dos-apoios-publicos": [HandCoins, "#4a7522", "#e6f3d7"],
  "patrimonio-publico-doado": [KeyRound, "#a35422", "#ffe6d5"],
  "o-estado-compra": [ShoppingCart, "#39589e", "#dfe9fd"],
  "empresas-em-rede": [Waypoints, "#06757c", "#d2f2f2"],
  "natal-em-contas": [Gift, "#a5395e", "#fbe0ea"],

  "liberdade-de-imprensa": [Feather, "#a24a27", "#ffe4d7"],
  "transparencia-dos-media": [RadioTower, "#355eac", "#dce9ff"],
  "deliberacoes-erc": [Files, "#674c92", "#ebe3f9"],

  "atlas-demografico": [UsersRound, "#28735b", "#d9f2e8"],
  "atlas-imigracao": [Globe2, "#4155b7", "#e1e6ff"],

  "atlas-do-futebol": [Shirt, "#167347", "#d5f4e3"],
  "sad-em-contas": [Receipt, "#295c99", "#dcecff"],

  "escolas-em-contexto": [School, "#2c6e7c", "#d6eff5"],
  "atlas-dos-cursos-superiores": [BookOpenCheck, "#7044af", "#eee3ff"],

  "mapa-das-emissoes-industriais": [Factory, "#4d6289", "#dfe8f7"],
  "portugal-mineiro": [Pickaxe, "#965336", "#fce5d8"],
  "atlas-associacoes-ambiente": [Sprout, "#437123", "#e4f3d6"],
  "a-agua-que-bebemos": [Droplets, "#006fac", "#d7efff"],
  "atlas-incendios-rurais": [Flame, "#b64719", "#ffe2d2"],

  "cinema-portugues-em-contas": [Clapperboard, "#8a456e", "#f6e2ef"],
};
