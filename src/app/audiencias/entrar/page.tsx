import { accessEnabled } from "@/services/audiencias-access-store";
import AudienciasAccessLogin from "@/components/admin/AudienciasAccessLogin";
import type { Metadata } from "next";
import AudienciasLogin from "@/components/admin/AudienciasLogin";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata: Metadata = {
  title: "Entrar nas audiências — PÁGINA UM",
  robots: { index: false, follow: false, nocache: true },
};

export default function AudienciasLoginPage() {
  return <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">{accessEnabled() ? <AudienciasAccessLogin /> : <AudienciasLogin />}</main>;
}
