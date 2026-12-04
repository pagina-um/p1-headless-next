import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { projectoMetadata } from "@/projectos/registry";
import { Caderno } from "./Caderno.client";

export const metadata = projectoMetadata("caderno-parlamentar");

export default function Page() {
  return (
    <>
      <Header section="Projectos" />
      <main className="min-w-0 bg-white">
        <h1 className="sr-only">
          Caderno Parlamentar · Índice de Desempenho Parlamentar
        </h1>
        <Caderno />
      </main>
      <PostFooter />
    </>
  );
}
