import { MagazineArchive } from "@/components/revistas/MagazineArchive";
export const revalidate = 300;
export const metadata = {
  title: "Suplemento Cultura · Edições digitais | PÁGINA UM",
  alternates: { canonical: "/cultura/revistas" },
};
export default function Page() {
  return <MagazineArchive cultura={true} />;
}
