import { issueId, type Revista } from "./model";

export const culturaIssues: Revista[] = [
  {
    number: 1,
    from: "2026-12-21",
    to: "2026-12-21",
    headline: "Maria Keil, a artista sem rótulos",
    description:
      "Conversas com Ana Pereira e António Caeiro, a crítica ao concerto de Worakls e uma agenda com 204 propostas.",
    pages: 72,
    bytes: 24993240,
    coverUrl: "/revistas/cultura-001.webp",
    pdfUrl:
      "https://paginaum-cultura-pdf.pav-1969.chatgpt.site/Suplemento_Cultura_01_21-12-2026.pdf",
  },
];

export function culturaReadPath(n: number, source: "homepage" | "arquivo") {
  return "/cultura/revistas/" + issueId(n) + "/ler?origem=" + source;
}
