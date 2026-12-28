"use client";
import { useEffect } from "react";

export function MapaAnterior({ destino }: { destino: string }) {
  useEffect(() => {
    const open = () => {
      if (window.location.hash === "#mapa") window.location.replace(destino);
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, [destino]);
  return null;
}
