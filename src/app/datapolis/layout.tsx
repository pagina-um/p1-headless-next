import type { ReactNode } from "react";
import { Header } from "@/components/layout/Header";

export default function DatapolisLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <Header section="DATAPOLIS" />
      {children}
    </>
  );
}
