import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import Infografia from "./_components/Infografia";
import edition from "./data/edicao.json";

export const metadata: Metadata = {
  title: edition.title + " | PÁGINA UM",
  description: edition.lead,
  alternates: { canonical: "/infografias/corpus-2024-diagnosticos" },
};

export default function InfografiaPage() {
  return (
    <>
      <Header />
      <main className="mx-auto w-full max-w-7xl px-4 py-8 md:py-12">
        <Infografia />
      </main>
      <PostFooter />
    </>
  );
}
