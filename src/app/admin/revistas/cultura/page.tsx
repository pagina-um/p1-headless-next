import { MagazineDesk } from "@/components/revistas/MagazineDesk";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Gerir · Suplemento Cultura | PÁGINA UM",
  robots: { index: false, follow: false },
};
export default function Page() {
  return <MagazineDesk desk="principal-cultura" />;
}
