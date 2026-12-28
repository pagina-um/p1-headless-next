import { getClient, GET_LATEST_POSTS_FOR_PROMO, cachedFor } from "@/services/wp-graphql"
import { historiasMeta } from "@/historias/registry"
import { historiaToStoryPost } from "@/historias/meta"
import { publicFrontPage } from "@/services/front-page"
import { order, type Article } from "./model"
import Desk from "./Desk"

export const metadata = { title: "Ensaio de paginação | PÁGINA UM", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

function clean(value?: string | null) {
  return (value || "").replace(/<[^>]*>/g, " ").replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g," ").trim()
}
export default async function Trial() {
  const [result, front] = await Promise.all([
    getClient().query(GET_LATEST_POSTS_FOR_PROMO, { first: 100 }, cachedFor(90)).toPromise(),
    publicFrontPage().catch(() => null)
  ])
  const posts = result.data?.posts?.nodes || []
  if (!posts.length) return <main className="p-8">Não foi possível obter os artigos. <a className="underline" href="/teste">Tentar de novo</a></main>
  const articles: Article[] = [...posts, ...historiasMeta().map(h => historiaToStoryPost(h))]
    .filter(p => p.uri && p.title).map(p => ({
      id: p.databaseId ? String(p.databaseId) : p.id, title: clean(p.title),
      date: String(p.date || ""), url: "https://paginaum.pt/" + String(p.uri).replace(/^\/+/,""),
      author: clean(p.author?.node.name), section: clean(p.categories?.nodes[0]?.name) || "PÁGINA UM",
      image: p.featuredImage?.node.sourceUrl || "", lead: clean(p.excerpt)
    })).sort((a,b) => b.date.localeCompare(a.date)).slice(0,100)
  const ids = articles.map(p => p.id)
  const current = (front?.blocks || []).filter(b => b.blockType === "story")
    .sort((a,b) => a.gridPosition.y - b.gridPosition.y || a.gridPosition.x - b.gridPosition.x)
    .map(b => b.blockType === "story" ? (b.databaseId ? String(b.databaseId) : b.postId) : "")
    .filter(id => ids.includes(id))
  return <Desk articles={articles} initial={order(current,ids)} matched={new Set(current).size} />
}
