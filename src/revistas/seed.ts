import type { Revista } from "./model";

// Approved first edition, PDF uploaded by the director through WordPress.
// Keep the original URL (including the encoded S3 key).
export const FIRST_ISSUE: Revista = {
  number: 1,
  from: "2026-12-05",
  to: "2026-12-11",
  headline: "Cancro: o país sem números",
  description: "A semana de jornalismo independente do PÁGINA UM, reunida numa revista. Investigações sobre saúde, justiça, ambiente, sociedade, jornalismo de dados e opinião.",
  pdfUrl: "https://p1-media-uploads.s3-accelerate.amazonaws.com/2026%2F12%2FPagina_UM_Revista_Semanal_001.pdf",
  coverUrl: "/revistas/capa-001.webp",
  pages: 118,
  bytes: 44371888,
};
