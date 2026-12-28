import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import { MapaNatal } from "../_components/MapaNatal";
import { headerImage, nav, slug, values, type Query } from "../archive";

export const metadata = { title: "Mapas | Natal em Contas" };

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const params = await searchParams;
  return (
    <ProjectoShell slug={slug} nav={nav} headerImage={headerImage}>
      <MapaNatal initial={values(params, "perfil")[0] || "Lisboa"} />
    </ProjectoShell>
  );
}
