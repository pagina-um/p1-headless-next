"use client";

import { useEffect, useState } from "react";
import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";

const origin = "https://palavra-de-governo-p1.pav-1969.chatgpt.site/";
const query = /^#(?:[IVX]{1,5}-\d{5}|governo-\d{1,2}|sector-\d{1,2}-\d{1,2}|transicao|resultados|prazos|posteriores|revisao|propostas)$/;

export function Arquivo() {
  const [hash, setHash] = useState("");
  useEffect(() => {
    function show() {
      const fragment = window.location.hash;
      setHash(query.test(fragment) ? fragment : "");
    }
    show();
    window.addEventListener("hashchange", show);
    return () => window.removeEventListener("hashchange", show);
  }, []);

  return (
    <>
      <ProjectoAccessBar section="politica">
        <a
          className="whitespace-nowrap font-semibold text-[#1256a2] hover:underline"
          href={origin + hash}
          target="_blank"
          rel="noopener noreferrer"
        >
          Abrir à parte <span aria-hidden="true">↗</span>
        </a>
      </ProjectoAccessBar>
      <iframe
        key={hash}
        title="Palavra de Governo — programas, medidas e provas de execução"
        src={origin + "?embed=1" + hash}
        referrerPolicy="origin"
        className="block h-[90dvh] w-full border-0"
      />
    </>
  );
}
