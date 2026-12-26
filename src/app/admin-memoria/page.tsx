import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { readDesk } from "@/memoria/store";
import { Editor } from "./Editor";

export const dynamic = "force-dynamic";
export const metadata = {title:"Memória · Administração",robots:{index:false,follow:false}};
export default async function AdminMemory() {
  if (editorialExportAuth(await headers()) !== "ok") return null;
  const initial = await readDesk().catch(()=>null);
  if (!initial) return <main className="p-8">Arquivo indisponível. Volte a tentar antes de editar.</main>;
  return <Editor initial={initial}/>;
}
