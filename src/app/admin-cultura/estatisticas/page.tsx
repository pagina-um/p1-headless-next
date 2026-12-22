import Link from "next/link";
import { headers } from "next/headers";
import {
  ADMIN_CULTURA_USERNAME,
  ADMIN_CULTURA_PASSWORD,
} from "@/services/config";
import { CulturaDownloads } from "@/components/revistas/CulturaDownloads";
import { StatisticsRefresh } from "@/components/revistas/StatisticsRefresh";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Downloads do Suplemento Cultura | PÁGINA UM",
  robots: { index: false, follow: false },
};

export default async function CultureStats() {
  const auth = (await headers()).get("authorization");
  if (
    !ADMIN_CULTURA_USERNAME ||
    !ADMIN_CULTURA_PASSWORD ||
    auth !==
      "Basic " +
        Buffer.from(
          ADMIN_CULTURA_USERNAME + ":" + ADMIN_CULTURA_PASSWORD
        ).toString("base64")
  ) {
    return <p>Acesso reservado à administração da Cultura.</p>;
  }
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          prefetch={false}
          className="font-semibold text-primary-dark"
          href="/admin-cultura"
        >
          ‹ Administração da Cultura
        </Link>
        <StatisticsRefresh />
      </div>
      <h1 className="mt-6 font-serif text-3xl font-bold">
        Estatísticas de leitura
      </h1>
      <CulturaDownloads />
    </main>
  );
}
