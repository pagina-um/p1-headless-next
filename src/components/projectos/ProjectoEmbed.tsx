import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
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
      <Header section="Projectos" />
      <main className="min-w-0 bg-white">
        <h1 className="sr-only">{project.title}</h1>
        <ProjectoAccessBar section={project.seccao} editionHref={src} />
        <iframe
          src={src}
          title={title ?? project.title}
          allow={allow}
          className="block h-[90dvh] w-full border-0"
        />
      </main>
      <PostFooter />
    </>
  );
}
