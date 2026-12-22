import { MagazineArchive } from "@/components/revistas/MagazineArchive";
export const revalidate = 300;
export const metadata = {
  title: "Revistas digitais | PÁGINA UM",
  description: "Arquivo de acesso livre da Revista Semanal do PÁGINA UM.",
  alternates: { canonical: "/revistas" },
};
export default function Page() {
  return <MagazineArchive cultura={false} />;
}
