import { combine } from "@/memoria/archive";
import { coverPhotos } from "@/memoria/Covers";
import { Collection } from "@/memoria/Collection";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { Front } from "@/memoria/Front";
import { readDesk } from "@/memoria/store";

export const dynamic = "force-dynamic";
export const metadata = { title:"Memória | PÁGINA UM", description:"Dossiers e artigos seleccionados do arquivo do PÁGINA UM." };
export default async function Memory() {
  const {live,archive} = await readDesk();
  const entries = combine(archive ?? []).filter(e=>e.tags.length);
  const leads = ["covid","acesso"].map((id,i)=>{
    const group=entries.filter(e=>i===0?e.tags.includes("covid"):e.tags.some(t=>t!=="covid"));
    return (group.find(e=>e.path.endsWith(i===0?"/covid-19-nos-hospitais-internamentos-e-obitos":"/tribunal-condena-policia-judiciaria-a-mostrar-documentos-sobre-bens-apreendidos"))??group[0])?.path??"";
  });
  const photos=await coverPhotos(leads.filter(Boolean));
  return <><Header section="Memória" /><main className="bg-[#f8f6f0]">
    <Front cards={live?.cards ?? []}/>
    <Collection entries={entries} leads={leads} photos={photos}/>
  </main><PostFooter/></>;
}
