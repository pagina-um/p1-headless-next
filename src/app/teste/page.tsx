import { getClient, GET_LATEST_POSTS_FOR_PROMO, GET_POSTS_BY_IDS, type StoryPost, cachedFor } from "@/services/wp-graphql"
import { historiasMeta } from "@/historias/registry"
import { historiaToStoryPost } from "@/historias/meta"
import { readFrontPage, isGrid } from "@/services/front-page"
import { homepageLayout } from "@/utils/homepageLayout"
import { homepageVideos } from "@/video/store"
import { videoForBlock } from "@/video/layout"
import { VideoBlock } from "@/components/video/VideoBlock"
import { sortBlocksZigzagThenMobilePriority } from "@/utils/sorting"
import { getStoryPostsIds } from "@/utils/categoryUtils"
import { CategoryCarouselServer } from "@/components/ui/CategoryCarousel.server"
import { StaticBlock } from "@/components/blocks/StaticBlock"
import { CategoryBlockServer } from "@/components/blocks/CategoryBlock.server"
import { HistoriasBlockServer } from "@/components/blocks/HistoriasBlock.server"
import { RevistaBlockServer } from "@/components/revistas/RevistaBlock.server"
import { Header } from "@/components/layout/Header"
import { PostFooter } from "@/components/post/PostFooter"
import { type Article } from "./model"
import type { StoryBlock } from "@/types"
import { Replica } from "./Desk"
import { unstable_cache } from "next/cache"



export const metadata = { title: "Ensaio de paginação | PÁGINA UM", robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

function clean(value?: string | null) {
  return (value || "").replace(/<[^>]*>/g, " ").replace(/&#(\d{1,6});/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g," ").trim()
}

async function published(){
  if(process.env.MYSQL_TURSO_DATABASE_URL && process.env.MYSQL_TURSO_AUTH_TOKEN){
    try { return homepageLayout((await readFrontPage()).grid) } catch { /* use the published endpoint */ }
  }
  const response=await fetch("https://paginaum.pt/api/grid",{cache:"no-store",signal:AbortSignal.timeout(12000)})
  if(!response.ok)throw Error("Published layout unavailable")
  const data=await response.json()
  if(!isGrid(data))throw Error("Invalid layout")
  return homepageLayout(data)
}
const snapshot=unstable_cache(async()=>{
  const [grid,videos]=await Promise.all([published(),homepageVideos()])
  return {grid,videos,time:new Date().toISOString()}
},["teste-pagina-um-20261228-v1"],{revalidate:false})

export default async function Trial() {
  const client=getClient()
  const [{grid,videos,time},latest]=await Promise.all([snapshot(),client.query(GET_LATEST_POSTS_FOR_PROMO,{first:100},cachedFor(90)).toPromise()])
  const blocks=sortBlocksZigzagThenMobilePriority(grid.blocks,6).filter(b=>
    b.blockType!=="static"||b.type!=="videoDestaque"||videoForBlock(b,videos)?.enabled)
  const stories=blocks.filter((b):b is StoryBlock=>b.blockType==="story")
  const ids=Array.from(new Set(stories.filter(b=>!b.historiaSlug).map(b=>String(b.databaseId))))
  const lookup=ids.length?await client.query(GET_POSTS_BY_IDS,{ids,first:ids.length},cachedFor(180)).toPromise():null
  if(lookup?.error)throw lookup.error
  const posts:Record<string,StoryPost>={}
  for(const p of latest.data?.posts?.nodes||[]){
    posts[String(p.databaseId)]={...p,content:"",tags:{nodes:[]},postFields:{antetitulo:p.categories?.nodes[0]?.name||"",chamadaDestaque:clean(p.excerpt)}} as unknown as StoryPost
  }
  for(const p of lookup?.data?.posts?.nodes||[])posts[String(p.databaseId)]={...p,content:""}
  for(const h of historiasMeta()){
    const post=historiaToStoryPost(h)
    posts[post.id]=post
  }
  const articles:Article[]=Object.entries(posts).map(([id,p])=>({
    id,title:clean(stories.find(b=>(b.historiaSlug?b.postId:String(b.databaseId))===id)?.title||p.title),
    date:String(p.date||""),url:"https://paginaum.pt/"+String(p.uri||"").replace(/^\/+/,""),
    author:clean(p.author?.node.name),section:clean(p.categories?.nodes[0]?.name)||"PÁGINA UM",
    image:p.featuredImage?.node.sourceUrl||"",lead:clean(p.excerpt)
  })).sort((a,b)=>b.date.localeCompare(a.date))
  const excludePostIds=getStoryPostsIds(blocks)
  const parts=blocks.map(b=>{
    if(b.blockType==="story")return null
    if(b.blockType==="category")return b.gridPosition.width*1.5>b.gridPosition.height?
      <CategoryCarouselServer key={b.uId} block={b} cardsPerView={b.postsPerPage} excludePostIds={excludePostIds}/>:
      <CategoryBlockServer key={b.uId} block={b} excludePostIds={excludePostIds}/>
    if(b.type==="revistaSemanal"||b.type==="revistaCultura")return <RevistaBlockServer key={b.uId} cultura={b.type==="revistaCultura"}/>
    if(b.type==="videoDestaque")return <VideoBlock key={b.uId} video={videoForBlock(b,videos)!} preview/>
    if(b.type==="historias")return <HistoriasBlockServer key={b.uId} block={b}/>
    return <StaticBlock key={b.uId} block={b} isAdmin={false}/>
  })
  const stamp=new Date(time).toLocaleString("pt-PT",{dateStyle:"short",timeStyle:"short",timeZone:"Europe/Lisbon"})
  return <Replica articles={articles} blocks={blocks} posts={posts} mast={<Header/>} foot={<PostFooter/>} parts={parts} stamp={stamp}/>
}
