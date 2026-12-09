import type { ReactNode } from "react";
import { Header } from "@/components/layout/Header";

export default function JornalismoDeDadosLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header section="Projectos" />
      {children}
    </>
  );
}
