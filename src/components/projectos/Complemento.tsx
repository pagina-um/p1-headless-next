import { complementos } from "@/projectos/complementos";
export function Complemento({slug}:{slug:string}) {
  const c = complementos[slug];
  if (!c) return null;
  return <details className="my-2 w-full min-w-0 max-w-full text-left text-sm font-normal normal-case tracking-normal text-stone-800">
    <summary className="cursor-pointer text-sky-800">{c.r.length ? "Dados complementares" : "Cobertura da edição"} · 26/12/2026</summary>
    <p className="py-2">{c.n}</p>
    {c.r.length > 0 && <div className="max-h-80 overflow-auto bg-white">
      <table className="w-full text-left text-xs tabular-nums">
        <thead className="sticky top-0 bg-stone-100"><tr>{c.h.map(h=><th key={h} className="p-2">{h}</th>)}</tr></thead>
        <tbody>{c.r.map((row,i)=><tr key={i} className="border-b">{row.map((v,j)=><td key={j} className="p-2">{v.startsWith("https://")?<a className="underline" href={v}>PDF</a>:v}</td>)}</tr>)}</tbody>
      </table>
    </div>}
    {slug === "transparencia-dos-media" && <div className="my-2 flex flex-wrap gap-3 underline">
      <a href="/datapolis-erc-20261226-orgaos.json" download>Descarregar 1.849 órgãos (JSON)</a>
      <a href="/datapolis-erc-20261226-entidades.json" download>Descarregar 1.440 entidades (JSON)</a>
    </div>}
    {c.u && <a className="underline" href={c.u}>Consultar fonte original</a>}
  </details>;
}
