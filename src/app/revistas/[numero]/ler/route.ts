import { getRevista } from "@/revistas/store";
import { magazineMediaUrl } from "@/revistas/model";
import { device,source,shouldCount } from "@/revistas/analytics-core";
import { recordOpening } from "@/revistas/analytics-store";
export const dynamic="force-dynamic";
export const runtime="nodejs";
type Props={params:Promise<{numero:string}>};
const headers={"Cache-Control":"private, no-store, max-age=0, must-revalidate","CDN-Cache-Control":"no-store","Vercel-CDN-Cache-Control":"no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"};
async function open(r:Request,{params}:Props,count:boolean){
  const {numero}=await params;
  if(!/^\d{1,6}$/.test(numero)||Number(numero)<1)return new Response(null,{status:404,headers});
  const issue=await getRevista(Number(numero));
  const url=magazineMediaUrl(issue?.pdfUrl,"pdf");
  if(!issue||!url)return new Response(null,{status:404,headers});
  if(count&&shouldCount(r,process.env.VERCEL_ENV)){
    try{await recordOpening(issue.number,source(r),device(r.headers));}catch{console.error("Magazine opening counter unavailable");}
  }
  return new Response(null,{status:302,headers:{...headers,Location:url}});
}
export async function GET(r:Request,p:Props){return open(r,p,true);}
export async function HEAD(r:Request,p:Props){return open(r,p,false);}
