import Link from "next/link";
import { accessIdentity } from "@/services/audiencias-access-store";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AudienciasPanel from "@/components/admin/AudienciasPanel";
import { audienciasRequestAuthStatus } from "@/services/audiencias-auth";
import { getAudienciasDefaults } from "@/services/audiencias-query";
import { audienciasDataStart } from "@/services/audiencias";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  title: "Audiências — PÁGINA UM",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AudienciasPage() {
  const requestHeaders = await headers();
  if ((await audienciasRequestAuthStatus(requestHeaders)) !== "authorised")
    redirect("/audiencias/entrar");
  const identity = await accessIdentity(requestHeaders);
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <nav
        aria-label="Secções das audiências"
        className="mb-6 flex flex-wrap items-center gap-2 border-b border-gray-200 pb-4 text-sm"
      >
        <Link
          prefetch={false}
          href="/audiencias"
          aria-current="page"
          className="rounded-md border border-stone-800 bg-stone-800 px-4 py-2 font-medium text-white"
        >
          Histórico
        </Link>
        <Link
          prefetch={false}
          href="/audiencias/directo"
          className="rounded-md border border-gray-200 bg-white px-4 py-2 text-stone-600 hover:border-stone-400"
        >
          Em directo
        </Link>
        {identity?.role === "admin" && (
          <Link
            prefetch={false}
            href="/audiencias/administracao"
            className="rounded-md border border-gray-200 bg-white px-4 py-2 text-stone-600 hover:border-stone-400 sm:ml-auto"
          >
            Gerir acessos
          </Link>
        )}
      </nav>
      <AudienciasPanel
        initialFilters={getAudienciasDefaults()}
        dataStart={audienciasDataStart()}
      />
    </main>
  );
}
