"use client";

import { useEffect, useState } from "react";
import { edicoes } from "@/projectos/datas";

let request: Promise<Record<string, string>> | undefined;
let expires = 0;
function latest() {
  if (!request || Date.now() >= expires) {
    expires = Date.now() + 60000;
    request = fetch("/datapolis/actualizacoes")
      .then(r => r.ok ? r.json() : edicoes)
      .catch(() => edicoes);
  }
  return request;
}

export function DataActualizacao({ slug }: { slug: string }) {
  const [dates, setDates] = useState(edicoes);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (!document.hidden) void latest().then(d => { if (active) setDates(d); });
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const date = dates[slug] || edicoes[slug];
  return (
    <span className="mt-2 block text-[13px] font-medium leading-5 text-stone-700 tabular-nums">
      {slug === "corpus" ? <>Gestão autónoma · Dados até <time dateTime="2024">2024</time></> :
        date ? <>Última actualização · <time dateTime={date}>{date.split("-").reverse().join("/")}</time></> :
          "Última actualização por confirmar"}
    </span>
  );
}
