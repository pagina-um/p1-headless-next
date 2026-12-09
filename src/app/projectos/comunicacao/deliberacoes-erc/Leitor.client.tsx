"use client";

import { ProjectoEditionLink } from "@/components/projectos/ProjectoEditionLink";
import { useEffect, useRef, useState } from "react";
import { archiveUrl, newspaperPath, SITE } from "./arquivo";

export function Leitor({ initialUrl }: { initialUrl: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [standalone, setStandalone] = useState(initialUrl);

  function requestLocation() {
    frame.current?.contentWindow?.postMessage({ type: "paginaum.erc.obter-localizacao" }, SITE);
  }

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== SITE || event.source !== frame.current?.contentWindow) return;
      const message = event.data;
      if (message?.type !== "paginaum.erc.localizacao" || typeof message.search !== "string" ||
          (message.path !== "/" && message.path !== "/leitor")) return;
      const active = archiveUrl(new URLSearchParams(message.search), message.path === "/leitor");
      const address = newspaperPath(active);
      setStandalone(active.href);
      if (address !== location.pathname + location.search) {
        window.history.replaceState(window.history.state, "", address);
      }
    }
    window.addEventListener("message", receive);
    requestLocation();
    return () => window.removeEventListener("message", receive);
  }, []);

  return (
    <>
      <iframe
        ref={frame}
        src={initialUrl}
        onLoad={requestLocation}
        title="Arquivo das Deliberações da ERC"
        allow="clipboard-write"
        className="block h-[85dvh] min-h-96 w-full border-0"
      />
      <p className="mx-auto max-w-7xl px-4 py-3 text-sm">
        <ProjectoEditionLink href={standalone}>
          Abrir o arquivo em ecrã inteiro
        </ProjectoEditionLink>
      </p>
    </>
  );
}
