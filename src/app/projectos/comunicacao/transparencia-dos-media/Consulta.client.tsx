"use client";

import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
import { useEffect, useRef, useState } from "react";
import { newspaperPath, readingUrl, SITE } from "./consulta";

export function Consulta({ initialUrl }: { initialUrl: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [currentUrl, setCurrentUrl] = useState(initialUrl);

  function requestLocation() {
    frame.current?.contentWindow?.postMessage({ type: "paginaum.transparencia.obter-localizacao" }, SITE);
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== SITE || event.source !== frame.current?.contentWindow) return;
      const message = event.data;
      if (message?.type !== "paginaum.transparencia.localizacao" ||
          typeof message.path !== "string" || typeof message.search !== "string") return;
      const url = readingUrl(message.path, message.search);
      if (!url) return;
      setCurrentUrl(url.href);
      const path = newspaperPath(url);
      if (path !== window.location.pathname + window.location.search) {
        window.history.replaceState(window.history.state, "", path);
      }
    }

    window.addEventListener("message", receive);
    requestLocation();
    return () => window.removeEventListener("message", receive);
  }, []);

  return (
    <>
      <iframe ref={frame} src={initialUrl} title="Transparência dos Media"
        onLoad={requestLocation} allow="clipboard-write" referrerPolicy="origin"
        className="block h-[85dvh] min-h-96 w-full border-0" />
      <p className="mx-auto max-w-7xl px-4 py-3 text-sm">
        <ProjectoEditionLink href={currentUrl}>
          Abrir a base de dados em ecrã inteiro
        </ProjectoEditionLink>
      </p>
    </>
  );
}
