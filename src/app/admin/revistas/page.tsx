import { MagazineDesk } from "@/components/revistas/MagazineDesk";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Gerir · Revista Semanal | PÁGINA UM",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <MagazineDesk desk="semanal" />;
}
