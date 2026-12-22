import {
  MagazineEdition,
  editionMetadata,
} from "@/components/revistas/MagazineEdition";
export const revalidate = 300;
type Props = { params: Promise<{ numero: string }> };
export function generateMetadata(props: Props) {
  return editionMetadata(props, false);
}
export default function Page({ params }: Props) {
  return <MagazineEdition params={params} cultura={false} />;
}
