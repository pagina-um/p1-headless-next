import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
import { projectoMetadata } from "@/projectos/registry";

const edition = "https://sad-em-contas.pav-1969.chatgpt.site";
export const metadata = {
  ...projectoMetadata("sad-em-contas"),
  alternates: { canonical: "https://paginaum.pt/projectos/desporto/sad-em-contas" },
};

export default function SadEmContasPage() {
  return (
    <main className="flex h-[100dvh] flex-col bg-white">
      <ProjectoAccessBar section="desporto">
        <ProjectoEditionLink href={edition} />
      </ProjectoAccessBar>
      <h1 className="sr-only">SAD em Contas</h1>
      <iframe src={edition} title="SAD em Contas — directório, contas anuais e radar financeiro" className="block min-h-0 w-full flex-1 border-0" />
    </main>
  );
}
