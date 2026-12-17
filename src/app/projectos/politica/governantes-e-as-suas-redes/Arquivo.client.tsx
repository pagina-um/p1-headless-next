"use client";

import { useEffect, useRef, useState } from "react";

const origin = "https://governantes-de-portugal-p1.pav-1969.chatgpt.site";
function validHash(hash: string) {
  return hash.length < 640 && /^(?:#(?:pessoas|governos|entidades|fontes|pessoa\/\d+(?:\/(?:sintese|fontes|percurso))?|entidade\/\d+|redes(?:\/(?:p\d+|e-[a-z0-9-]+)?){0,3}))?$/.test(hash);
}

export function Arquivo() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState("");

  useEffect(() => {
    function show() {
      const hash = window.location.hash;
      setSrc(origin + "/?embed=1" + (validHash(hash) ? hash : ""));
    }

    function receive(event: MessageEvent) {
      if (
        event.origin !== origin ||
        !frame.current ||
        event.source !== frame.current.contentWindow ||
        event.data?.type !== "governantes:location"
      )
        return;
      const hash: unknown = event.data.hash;
      if (typeof hash !== "string" || !validHash(hash)) return;
      const url = new URL(window.location.href);
      if (url.hash === hash) return;
      url.hash = hash;
      window.history.replaceState(window.history.state, "", url);
    }

    window.addEventListener("message", receive);
    window.addEventListener("hashchange", show);
    show();
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("hashchange", show);
    };
  }, []);

  return (
    <>
      {src && (
        <iframe
          ref={frame}
          src={src}
          title="Governantes, governos, entidades e redes"
          referrerPolicy="origin"
          allow="clipboard-write"
          className="block h-[90dvh] w-full border-0"
        />
      )}
      <noscript>
        <p className="mx-auto max-w-7xl px-4 py-4">
          Active o JavaScript para consultar o arquivo interactivo ou consulte os{" "}
          <a className="underline" href="https://www.parlamento.pt/">
            documentos da Assembleia da República
          </a>
          .
        </p>
      </noscript>
    </>
  );
}
