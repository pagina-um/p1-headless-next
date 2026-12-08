import type { Metadata } from "next";
import { headers } from "next/headers";
import AudienciasPanel from "@/components/admin/AudienciasPanel";
import { audienciasAuthStatus } from "@/services/audiencias-auth";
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
  if (audienciasAuthStatus(requestHeaders.get("authorization")) !== "authorised") {
    return <main className="mx-auto max-w-xl px-4 py-12"><h1 className="font-serif text-2xl font-bold">Acesso reservado</h1><p className="mt-3">A consulta das audiências requer autenticação.</p></main>;
  }
  return <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8"><AudienciasPanel initialFilters={getAudienciasDefaults()} dataStart={audienciasDataStart()} /></main>;
}
