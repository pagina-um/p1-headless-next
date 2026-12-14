"use client";
import "@/components/projectos/identidade.css";
import { usePathname } from "next/navigation";
import fichas from "@/components/projectos/fichas.json";
import type { ReactNode } from "react";
import { Header } from "@/components/layout/Header";

export default function JornalismoDeDadosLayout({
  children,
}: {
  children: ReactNode;
}) {
  const path = usePathname();
  const projecto = path.split("/").some((part) => Object.hasOwn(fichas, part));
  return (
    <>
      {!projecto && <Header section="DATAPOLIS" />}
      {children}
    </>
  );
}
