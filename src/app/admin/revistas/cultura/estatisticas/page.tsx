import { MagazineStats } from "@/components/revistas/MagazineStats";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Estatísticas · Suplemento Cultura | PÁGINA UM",
  robots: { index: false, follow: false },
};
export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ edicao?: string | string[] }>;
}) {
  return <MagazineStats desk="principal-cultura" searchParams={searchParams} />;
}
