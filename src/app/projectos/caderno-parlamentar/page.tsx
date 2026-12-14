import { Cabecalho, Ficha } from "@/components/projectos/Identidade";
import { projectoMetadata } from "@/projectos/registry";
import { Caderno } from "./Caderno.client";

export const metadata = projectoMetadata("caderno-parlamentar");

export default function Page() {
  return (
    <>
      <Cabecalho slug="caderno-parlamentar" />
      <main className="min-w-0 bg-white">
        <Caderno />
      </main>
      <Ficha slug="caderno-parlamentar" />
    </>
  );
}
