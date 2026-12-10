import type { Metadata } from "next";
import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import Infografia from "./_components/Infografia";
import edition from "./data/edicao.json";

export const metadata: Metadata = {
  title: edition.title + " | PÁGINA UM",
  description: edition.lead,
  openGraph: {
    title: edition.title,
    description: edition.lead,
    images: [{ url: "/infografias/corpus-2024-volume/dos-0-aos-109-anos.jpg", width: 1808, height: 400, alt: "Fotografias de Alex Hockett, Alexander Grey e Alpay Tonga." }],
  },
  alternates: { canonical: "/infografias/corpus-2024-volume" },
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
