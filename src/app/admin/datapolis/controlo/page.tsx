import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { PROJECTOS, projectoHref } from "@/projectos/registry";
import { catalog } from "../catalogo";
import { reasons } from "../estado";
import Control from "./Control";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "DataPolis · Painel de controlo | PÁGINA UM",
  robots: { index: false, follow: false },
};

export default async function ControlRoom() {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;

  const projects = PROJECTOS.filter(
    (p) => p.slug !== "corpus" && Object.hasOwn(catalog, p.slug)
  ).map((p) => ({
    slug: p.slug,
    title: p.title,
    url: projectoHref(p),
    ...catalog[p.slug],
  }));
  const origin = process.env.DATAPOLIS_PANEL_ORIGIN || "";
  const site = /^https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.chatgpt\.site$/.test(origin)
    ? origin
    : "";
  return <Control projects={projects} reasons={reasons} site={site} />;
}
