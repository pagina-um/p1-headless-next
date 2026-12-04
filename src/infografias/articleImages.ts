import { parserOptions } from "@/utils/wpParsing";

// Keep the WordPress article, including its audio, captions and later edits.
// Only articles listed here need a renderer for existing media attachments.
export async function getArticleParserOptions(slug: string) {
  if (
    slug ===
    "pedro-nuno-santos-e-o-pior-deputado-paulo-muacho-e-o-melhor-no-indice-parlamentar-do-pagina-um"
  ) {
    const { idpImageOptions } = await import(
      "@/components/infografias/idp-dezembro-2026/articleImages"
    );
    return idpImageOptions;
  }
  return parserOptions;
}
