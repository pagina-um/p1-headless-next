import Link from "next/link";
import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { PROJECTOS } from "@/projectos/registry";
import { catalog } from "../catalogo";
import Panel from "./Radar";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Radar de investigação | DATAPOLIS",
  robots: { index: false, follow: false },
};
export default async function Page() {
  if (editorialExportAuth(new Headers(await headers())) !== "ok")
    return <main>Acesso reservado à administração.</main>;
  const names = Object.fromEntries(
    PROJECTOS.filter((p) => Object.hasOwn(catalog, p.slug)).map((p) => [
      p.slug,
      p.title,
    ])
  );
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 text-stone-900 sm:px-7">
      <Link href="/admin/datapolis" className="text-sm underline">
        ← Central de actualizações
      </Link>
      <header className="mt-6 border-t-4 border-red-800 pt-4">
        <p className="font-bold uppercase tracking-widest text-red-800">
          DATAPOLIS
        </p>
        <h1 className="font-serif text-3xl font-bold md:text-5xl">
          Radar de investigação
        </h1>
        <p className="my-3 text-sm text-stone-600">
          Área reservada à direcção editorial. As minutas ficam sempre sujeitas
          a revisão. O Radar não publica artigos.
        </p>
      </header>
      <Panel names={names} />
    </main>
  );
}
