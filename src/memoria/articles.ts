import { historiasMeta, historiaPath } from "@/historias/registry";
import { WP_URL } from "@/services/config";
import { cardSchema, pathPattern, type Card } from "./model";

function plain(value = "") {
  return (value || "").replace(/<[^>]*>/g, " ").replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/\s+/g," ").trim();
}
type Post = {
  uri: string; title: string; content: string; excerpt: string;
  postFields?: { antetitulo: string; chamadaDestaque: string };
  featuredImage?: { node?: { sourceUrl: string } };
};
export async function lookup(query: string) {
  const path = query.replace(/^https?:\/\/(www\.)?paginaum\.pt/i,"").split(/[?#]/)[0].replace(/\/$/,"");
  const direct = pathPattern.test(path);
  const local = historiasMeta().filter(h => direct ? historiaPath(h) === path :
    h.title.toLowerCase().includes(query.toLowerCase())).map(h => ({
      card: { title: h.title, path: historiaPath(h), kicker: h.antetitulo, intro: h.lede, image: h.cover?.src || "", topic: "" },
      body: h.lede,
    }));
  if (direct && local.length) return local;
  const fields = "uri title excerpt content postFields { antetitulo chamadaDestaque } featuredImage { node { sourceUrl } }";
  const response = await fetch(WP_URL + "graphql", {
    method: "POST", cache: "no-store", signal: AbortSignal.timeout(12000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query: direct ? "query Memory($term:String!){postBy(slug:$term){" + fields + "}}" :
        "query Memory($term:String!){posts(first:15,where:{status:PUBLISH,search:$term}){nodes{" + fields + "}}}",
      variables: { term: direct ? path.split("/").pop() : query },
    }),
  });
  const result = await response.json();
  if (!response.ok || !result.data || (!direct && !result.data.posts?.nodes)) {
    if (local.length) return local;
    throw new Error("Archive unavailable");
  }
  const found: {card: Card; body: string}[] = local;
  const posts: Post[] = direct ? [result.data.postBy].filter(Boolean) : result.data.posts.nodes;
  for (const p of posts) {
    const uri = (p.uri || "").replace(/\/$/,"");
    if (direct && path !== uri) continue;
    const body = plain(p.content);
    const parsed = cardSchema.safeParse({
      path: uri, topic: "", title: plain(p.title), kicker: plain(p.postFields?.antetitulo).slice(0,120),
      intro: (plain(p.postFields?.chamadaDestaque) || plain(p.excerpt) || body).slice(0,480),
      image: (p.featuredImage?.node?.sourceUrl || "").replace(/^http:/,"https:"),
    });
    if (parsed.success) found.push({card: parsed.data, body});
  }
  return found;
}
