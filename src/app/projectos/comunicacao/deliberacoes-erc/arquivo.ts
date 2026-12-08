export const SITE = "https://arquivo-deliberacoes-erc.pav-1969.chatgpt.site";
export const PATH = "/projectos/comunicacao/deliberacoes-erc";

const fields = new Set([
  "ficha", "documento", "vista", "p", "ord", "q", "ano", "tipo", "ocs", "categoria",
  "meio", "sentido", "proc", "ambito", "topico", "catalogo", "estado", "papel", "ent", "full",
]);

export function archiveUrl(params: URLSearchParams, reader: boolean) {
  const url = new URL(reader && params.has("ficha") ? "/leitor" : "/", SITE);
  params.forEach((value, name) => {
    if (fields.has(name) && !url.searchParams.has(name)) url.searchParams.set(name, value);
  });
  return url;
}

export function newspaperPath(url: URL) {
  const params = new URLSearchParams(url.search);
  if (url.pathname === "/leitor") params.set("original", "1");
  return params.size ? `${PATH}?${params}` : PATH;
}
