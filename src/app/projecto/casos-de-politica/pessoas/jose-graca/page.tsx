import Link from "next/link";
import { ProjectoShell } from "@/components/projectos/ProjectoShell";
import { BASE, NAV, SLUG } from "../../_lib/archive";

export const metadata = {
  title: "José Graça · Loulé e Pedrógão Grande | Casos de Política | Página UM",
  alternates: { canonical: `${BASE}/pessoas/jose-graca` },
};

export default function Page() {
  return (
    <ProjectoShell slug={SLUG} nav={NAV}>
      <div className="max-w-3xl">
        <h2>José Graça</h2>
        <p>
          Uma versão anterior do índice reuniu por engano dois autarcas conhecidos
          pelo mesmo nome. Cada um tem agora a sua ficha individual.
        </p>
        <ul className="mt-4 list-disc space-y-3 pl-5">
          <li>
            <Link href={`${BASE}/pessoas/jose-manuel-valente-graca`} className="text-primary underline">
              José Manuel Valente Graça — Loulé
            </Link>
          </li>
          <li>
            <Link href={`${BASE}/pessoas/jose-antunes-graca`} className="text-primary underline">
              José Antunes Graça — Pedrógão Grande
            </Link>
          </li>
        </ul>
      </div>
    </ProjectoShell>
  );
}
