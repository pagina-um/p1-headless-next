export const SITE = "https://transparencia-dos-media-pagina-um.pav-1969.chatgpt.site";
export const PROJECT_PATH = "/projectos/comunicacao/transparencia-dos-media";

const paths = new Set([
  "/", "/panorama", "/directorio", "/contas", "/rankings", "/fontes", "/indice",
  "/mencoes", "/territorios", "/ficha", "/original", "/pesquisa-erc", "/documento",
]);

export function readingUrl(path: string, search: string) {
  if (!paths.has(path)) return null;
  const url = new URL(path === "/panorama" ? "/" : path, SITE);
  url.search = search;
  return url;
}

export function newspaperPath(url: URL) {
  return PROJECT_PATH + (url.pathname === "/" ? "" : url.pathname) + url.search;
}
