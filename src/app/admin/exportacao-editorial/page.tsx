import Link from "next/link";
import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { Logo } from "@/components/ui/Logo";
import { ExportadorEditorial } from "./ExportadorEditorial";

export const dynamic = "force-dynamic";
export const metadata = { title: "Exportação editorial | PÁGINA UM", robots: { index: false, follow: false } };

export default async function EditorialExportPage() {
  const auth = editorialExportAuth(new Headers(await headers()));
  if (auth !== "ok") return <main className="p-8">Acesso reservado à administração.</main>;
  return <main className="max-w-3xl mx-auto px-4 py-8 md:py-12">
    <div className="max-w-[240px] mb-6"><Logo /></div>
    <Link href="/admin" className="text-primary text-sm">Voltar à administração</Link>
    <h1 className="font-serif font-bold text-4xl mt-4">Exportação editorial</h1>
    <p className="mt-4 leading-relaxed text-stone-600">Recolha os artigos publicados, com o seu texto integral, metadados e imagens, para a produção de revistas e arquivos. O ficheiro ZIP é criado no seu navegador, sem alterar o site.</p>
    <ExportadorEditorial />
  </main>;
}
