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
  if (await audienciasRequestAuthStatus(requestHeaders) !== "authorised") redirect("/audiencias/entrar");
  const identity = await accessIdentity(requestHeaders);
  return <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{identity?.role === "admin" && <Link prefetch={false} href="/audiencias/administracao" className="mb-4 inline-block rounded border border-stone-400 bg-white px-4 py-2 text-sm font-medium">Gerir acessos à Audiência</Link>}<AudienciasPanel initialFilters={getAudienciasDefaults()} dataStart={audienciasDataStart()} /></main>;
}
