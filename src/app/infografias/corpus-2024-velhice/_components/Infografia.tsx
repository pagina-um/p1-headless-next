import { Figure } from "@/app/infografias/corpus-2024-volume/_components/Controls";
import Interactive from "@/app/infografias/corpus-2024-infancia/_components/ClinicalLines.client";
import edition from "../data/edicao.json";
import data from "../data/idade.json";

export default function Infografia() {
  return (
    <Figure edition={edition}>
      <Interactive data={data} />
    </Figure>
  );
}
