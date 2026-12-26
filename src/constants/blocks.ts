import type { StaticBlockType } from "../types";
import { SHOP_PROMO_TYPES, shopPromoDefinition } from "@/config/shopPromos";

type StaticBlockDefinition = {
  type: StaticBlockType;
  title: string;
  content: string;
  defaultSize: { width: number; height: number };
  [key: string]: any;
};

export const STATIC_BLOCKS: Record<string, StaticBlockDefinition> = {
  newsletter: {
    type: "newsletter",
    title: "Newsletter Subscription",
    content:
      "Stay updated with our latest news and stories delivered directly to your inbox.",
    defaultSize: { width: 3, height: 1 },
  },
  podcast: {
    type: "podcast",
    title: "Latest Podcasts",
    content:
      "Listen to our latest episodes discussing current events and in-depth stories.",
    defaultSize: { width: 3, height: 2 },
    episodes: [
      {
        id: 1,
        title: "The Future of AI in Journalism",
        duration: "32:15",
        date: "2024-03-15",
        description:
          "Exploring how artificial intelligence is reshaping modern journalism.",
        audioUrl: "https://example.com/podcast-1.mp3",
      },
      {
        id: 2,
        title: "Climate Change: Local Impact",
        duration: "28:45",
        date: "2024-03-08",
        description:
          "Investigating how climate change affects our local communities.",
        audioUrl: "https://example.com/podcast-2.mp3",
      },
      {
        id: 3,
        title: "Democracy in the Digital Age",
        duration: "35:20",
        date: "2024-03-01",
        description:
          "Analyzing the challenges of maintaining democratic values in the era of social media.",
        audioUrl: "https://example.com/podcast-3.mp3",
      },
    ],
  },
  divider: {
    type: "divider",
    title: "Divider",
    content: "A simple divider to separate content.",
    defaultSize: { width: 10, height: 1 },
  },
  donation: {
    type: "donation",
    title: "Apoiar",
    content: "Support independent journalism by making a donation.",
    defaultSize: { width: 3, height: 4 },
  },
  accountsCounter: {
    type: "accountsCounter",
    title: "Contador de Contas",
    content:
      "Contagem desde a data em que as contas deviam ter sido apresentadas.",
    defaultSize: { width: 4, height: 2 },
  },
  bookPresale: {
    type: "bookPresale",
    title: "Livro: Correio Mercantil de Brás Cubas",
    content: "Correio Mercantil de Brás Cubas à venda.",
    defaultSize: { width: 4, height: 3 },
  },
  bookPresalePrimado: {
    type: "bookPresalePrimado",
    title: "Livro: Primado do Direito",
    content: "Primado do Direito, de Miguel dos Santos Pereira, à venda.",
    defaultSize: { width: 4, height: 3 },
  },
  bookPresaleValores: {
    type: "bookPresaleValores",
    title: "Livro: Valores em vez de Ideologias",
    content:
      "Valores em vez de Ideologias, de Pedro Almeida Vieira, em pré-venda.",
    defaultSize: { width: 4, height: 3 },
  },
  ...Object.fromEntries(
    SHOP_PROMO_TYPES.map(type => [type, shopPromoDefinition(type)])
  ),
  culturaBanner: {
    type: "culturaBanner",
    title: "Suplemento Cultura",
    content: "Ligação directa ao suplemento de Cultura.",
    defaultSize: { width: 3, height: 2 },
  },
  memoriaVertical: {
    type: "memoriaVertical",
    title: "Memória · Vertical",
    content: "Dossier rotativo com fotografia e número de artigos. Para a coluna lateral.",
    defaultSize: { width: 3, height: 6 },
  },
  memoriaHorizontal: {
    type: "memoriaHorizontal",
    title: "Memória · Horizontal",
    content: "Dossier rotativo com fotografia ao lado do texto. Para uma faixa larga.",
    defaultSize: { width: 7, height: 4 },
  },
  culturaFacebook: {
    type: "culturaFacebook",
    title: "Cultura · Facebook",
    content: "Subscreva o Suplemento Cultura no Facebook.",
    defaultSize: { width: 3, height: 2 },
  },
  projecto: {
    type: "projecto",
    title: "Projecto em destaque",
    content:
      "Cartão do projecto especial escolhido em src/config/destaques.ts (blocoHomepage).",
    defaultSize: { width: 3, height: 3 },
  },
  videoDestaque: {
    type: "videoDestaque",
    title: "Vídeo em destaque",
    content: "Abre o vídeo no YouTube. Arraste o bloco para o lugar pretendido na grelha.",
    defaultSize: { width: 3, height: 3 },
  },
  revistaCultura: {
    type: "revistaCultura",
    title: "Suplemento Cultura · Edição digital",
    content: "Capa e ligação ao PDF da edição mais recente do Suplemento Cultura.",
    defaultSize: { width: 4, height: 4 },
  },
  revistaSemanal: {
    type: "revistaSemanal",
    title: "Revista Semanal",
    content: "Capa e ligação directa à edição mais recente. Actualiza-se quando é publicada uma revista.",
    defaultSize: { width: 4, height: 4 },
  },
  historias: {
    type: "historias",
    title: "Histórias do repositório",
    content:
      "As quatro histórias mais recentes escritas directamente no site (src/historias), sem WordPress.",
    defaultSize: { width: 3, height: 4 },
  },
};

export const GRID_COLUMNS = 10;

export const ROW_HEIGHT = 48;

export const BLOCK_MIN_ROWS = 4;
