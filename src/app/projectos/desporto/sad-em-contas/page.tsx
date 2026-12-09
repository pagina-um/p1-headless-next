import { ProjectoEmbed } from "@/components/projectos/ProjectoEmbed";
import { projectoMetadata } from "@/projectos/registry";

const edition = "https://sad-em-contas.pav-1969.chatgpt.site";
export const metadata = {
  ...projectoMetadata("sad-em-contas"),
  alternates: { canonical: "https://paginaum.pt/projectos/desporto/sad-em-contas" },
};

export default function SadEmContasPage() {
  return (
    <ProjectoEmbed
      slug="sad-em-contas"
      src={edition}
      title="SAD em Contas — directório, contas anuais e radar financeiro"
    />
  );
}
