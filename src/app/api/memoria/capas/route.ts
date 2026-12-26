import { combine, inSection } from "@/memoria/archive";
import { coverPhotos } from "@/memoria/Covers";
import { dossiers, identity } from "@/memoria/dossiers";
import { readDesk } from "@/memoria/store";

export const dynamic="force-dynamic";
export async function GET(){
  const {archive}=await readDesk();
  const entries=combine(archive??[]).filter(e=>e.tags.length);
  const items=dossiers.flatMap(d=>{
    const group=entries.filter(e=>inSection(e,d.id));
    if(!group.length)return [];
    const lead=group.find(e=>e.path===d.lead)??group[0];
    const {ink,summary}=identity(d.id);
    return [{id:d.id,title:d.title,ink,summary,count:group.length,path:lead.path}];
  });
  const photos=await coverPhotos(items.map(d=>d.path));
  return Response.json(items.map(({path,...card})=>({...card,image:photos[path]})),{
    headers:{"Cache-Control":"public, max-age=60, s-maxage=300, stale-while-revalidate=600"}
  });
}
