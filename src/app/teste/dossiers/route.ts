import { getClient, GET_POSTS_BY_CATEGORY_SLUG, GET_CORPUS_HIGHLIGHT, cachedFor } from "@/services/wp-graphql"

const archives = ["corpus","correiomercantil","p1podcast","opiniao","burla-nas-escolas","cronica","editorial","desmascarar-influencers","geografia-das-pequenas-vergonhas","visaodomundo","horapolitica","arranhadelas","cadernodosmundos"]
function plain(value?:string|null) {
  return (value||"").replace(/<[^>]*>/g," ").replace(/&#(\d{1,6});/g,(_,n)=>String.fromCodePoint(Number(n)))
    .replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&nbsp;/g," ").replace(/&hellip;/g,"…").trim()
}

export async function GET(request:Request) {
  const slug=new URL(request.url).searchParams.get("rubrica")||""
  if(!archives.includes(slug)) return Response.json([], {status:404})
  try {
    const client=getClient()
    const corpus=slug==="corpus"
    const highlight=corpus?(await client.query(GET_CORPUS_HIGHLIGHT,{},cachedFor(300))).data?.posts?.nodes[0]:undefined
    const {data,error}=await client.query(GET_POSTS_BY_CATEGORY_SLUG,{
      slug,postsPerPage:12,
      excludePostIds:highlight?[String(highlight.databaseId)]:undefined,
      orderBy:corpus?[{field:"MENU_ORDER",order:"ASC"},{field:"DATE",order:"DESC"}]:undefined
    },cachedFor(300))
    if(error) throw error
    const posts=data?.posts?.nodes||[]
    const rows=(highlight?[highlight,...posts.filter(p=>p.id!==highlight.id)]:posts)
      .filter(p=>p.uri&&p.title).slice(0,12).map(p=>({
        title:plain(p.title),date:String(p.date||"").slice(0,10),author:plain(p.author?.node.name),
        kicker:plain((p.postFields as {antetitulo?:string|null}|null|undefined)?.antetitulo),image:p.featuredImage?.node.sourceUrl||"",
        href:"https://paginaum.pt/"+String(p.uri).replace(/^\/+/,"")
      }))
    return Response.json(rows,{headers:{"Cache-Control":"public, max-age=60, s-maxage=300","X-Robots-Tag":"noindex"}})
  } catch {
    return Response.json([], {status:503,headers:{"Cache-Control":"no-store"}})
  }
}
