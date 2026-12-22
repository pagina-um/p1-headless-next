import { Header } from "@/components/layout/Header";
import { PostFooter } from "@/components/post/PostFooter";
import { RevistaCard } from "@/components/revistas/RevistaCard";
import { culturaIssues } from "@/revistas/cultura";
import Link from "next/link";

export const metadata = {
  title: "Suplemento Cultura · Edições digitais | PÁGINA UM",
  alternates: { canonical: "/cultura/revistas" },
};

export default function CultureArchive() {
  return (
    <>
      <Header section="Cultura" accentColor="#f5f0e8" />
      <main className="mx-auto max-w-5xl px-4 py-10">
        <Link href="/cultura" className="text-sm font-bold text-primary-dark">
          ‹ Cultura
        </Link>
        <h1 className="mt-4 font-serif text-4xl font-bold">
          Arquivo do Suplemento Cultura
        </h1>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {culturaIssues.map((issue) => (
            <article key={issue.number}>
              <RevistaCard issue={issue} cultura archive />
            </article>
          ))}
        </div>
      </main>
      <PostFooter />
    </>
  );
}
