import { combine, inSection } from "@/memoria/archive";
import { coverPhotos } from "@/memoria/Covers";
import { dossiers } from "@/memoria/dossiers";
import { Collection } from "@/memoria/Collection";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { readDesk } from "@/memoria/store";

export const dynamic = "force-dynamic";
export const metadata = { title:"Memória | PÁGINA UM", description:"Dossiers e artigos seleccionados do arquivo do PÁGINA UM." };
export default async function Memory() {
  const {archive} = await readDesk();
  const entries = combine(archive ?? []).filter(e=>e.tags.length);
  const leads=dossiers.map(d=>{
    const group=entries.filter(e=>inSection(e,d.id));
    return (group.find(e=>e.path===d.lead)??group[0])?.path;
  }).filter(Boolean);
  const photos=await coverPhotos(Array.from(new Set(leads)));
  return <><Header section="Memória" /><main className="bg-[#f8f6f0]">
    <Collection entries={entries} photos={photos} start={Math.floor(Math.random()*leads.length)}/>
  </main><PostFooter/></>;
}
