import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { Front } from "@/memoria/Front";
import { readDesk } from "@/memoria/store";

export const dynamic = "force-dynamic";
export const metadata = { title:"Memória | PÁGINA UM", description:"Dossiers e artigos seleccionados do arquivo do PÁGINA UM." };
export default async function Memory() {
  const {live} = await readDesk();
  return <><Header section="Memória" /><main><Front cards={live?.cards ?? []}/></main><PostFooter/></>;
}
