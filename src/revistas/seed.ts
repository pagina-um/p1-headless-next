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

// Issues published with the site. Admin corrections take precedence by number.
export const weeklyIssues: Revista[] = [
  FIRST_ISSUE,
  {
    number: 3,
    from: "2026-12-19",
    to: "2026-12-25",
    headline: "Escândalo Tamiflu",
    description:
      "Que benefício trouxe o Tamiflu aos doentes com gripe em estado crítico? E quanto facturou a Roche com o antigripal? Nesta edição, leia também a investigação sobre as obras de arte do Metro de Lisboa, conheça os 44 projectos do DATAPOLIS, lançado no quinto aniversário do PÁGINA UM, e visite com Brás Cubas «A casa do Serafim».",
    pdfUrl: "https://p1-media-uploads.s3-accelerate.amazonaws.com/2026%2F12%2FPagina_UM_Revista_Semanal_003_2026-12-19_2026-12-25.pdf",
    coverUrl: "/revistas/capa-003.webp",
    pages: 117,
    bytes: 42000323,
  },
];
