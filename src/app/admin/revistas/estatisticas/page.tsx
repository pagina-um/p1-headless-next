import { MagazineStats } from "@/components/revistas/MagazineStats";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Estatísticas · Revista Semanal | PÁGINA UM",
  robots: { index: false, follow: false },
};
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ edicao?: string | string[] }>;
}) {
  return <MagazineStats desk="semanal" searchParams={searchParams} />;
}
