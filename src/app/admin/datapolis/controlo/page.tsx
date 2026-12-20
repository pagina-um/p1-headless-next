import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import {
  PROJECTOS,
  SECCOES_PROJECTOS,
  projectoHref,
} from "@/projectos/registry";
import { catalog } from "../catalogo";
import { reasons } from "../estado";
import Control from "./Control";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "DataPolis · Fila em directo | PÁGINA UM",
  robots: { index: false, follow: false },
};

export default async function ControlRoom({
  searchParams,
}: {
  searchParams: Promise<{ fila?: string | string[] }>;
}) {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;

  const projects = PROJECTOS.filter(
    (p) => p.slug !== "corpus" && Object.hasOwn(catalog, p.slug)
  ).map((p) => ({
    slug: p.slug,
    title: p.title,
    url: projectoHref(p),
    section: p.seccao ? SECCOES_PROJECTOS[p.seccao].title : "Sem secção",
    panel: !!process.env.DATAPOLIS_PANEL_ORIGIN,
    ...catalog[p.slug],
  }));
  const { fila } = await searchParams;
  const initialQuery = projects.find((p) => p.slug === fila)?.title || "";
  return (
    <Control
      projects={projects}
      reasons={reasons}
      initialQuery={initialQuery}
    />
  );
}
