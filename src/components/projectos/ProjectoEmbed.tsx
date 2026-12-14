import { Cabecalho, Ficha } from "@/components/projectos/Identidade";

import { getProjecto } from "@/projectos/registry";
import { ProjectoAccessBar } from "./ProjectoAccessBar";

export function ProjectoEmbed({
  slug,
  src,
  title,
  allow,
}: {
  slug: string;
  src: string;
  title?: string;
  allow?: string;
}) {
  const project = getProjecto(slug);
  return (
    <>
      <Cabecalho slug={slug} />
      <main className="min-w-0 bg-white">
        <ProjectoAccessBar section={project.seccao} />
        <iframe
          src={src}
          title={title ?? project.title}
          allow={allow}
          className="block h-[90dvh] w-full border-0"
        />
      </main>
      <Ficha slug={slug} />
    </>
  );
}
