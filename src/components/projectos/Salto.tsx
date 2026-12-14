"use client";

// Do not write to the hash. Some projects use it for the current search.
export function Salto({ topo = false }: { topo?: boolean }) {
  return (
    <button
      type="button"
      className={
        topo ? "dp-up" : "text-sm font-medium underline underline-offset-4"
      }
      aria-label={topo ? "Voltar ao início" : "Ficha técnica"}
      onClick={() => {
        const el = document.getElementById(topo ? "dp-inicio" : "dp-ficha");
        el?.focus({ preventScroll: true });
        el?.scrollIntoView({ block: "start" });
      }}
    >
      {topo ? "↑" : "Ficha técnica ↓"}
    </button>
  );
}
