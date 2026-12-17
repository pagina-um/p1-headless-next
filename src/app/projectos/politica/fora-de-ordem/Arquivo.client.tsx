"use client";

import { useEffect, useRef, useState } from "react";

const origin = "https://fora-de-ordem-parlamento.pav-1969.chatgpt.site";
const sections = new Set([
  "",
  "#deputados",
  "#partidos",
  "#rankings",
  "#rankings/deputados",
  "#rankings/partidos",
  "#graficos",
  "#metodologia",
]);

export function Arquivo() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [src, setSrc] = useState("");

  useEffect(() => {
    function show() {
      const hash = window.location.hash;
      setSrc(origin + "/?embed=1" + (sections.has(hash) ? hash : ""));
    }

    function receive(event: MessageEvent) {
      if (
        event.origin !== origin ||
        !frame.current ||
        event.source !== frame.current.contentWindow ||
        event.data?.type !== "fora-de-ordem:location"
      )
        return;
      const hash: unknown = event.data.hash;
      if (typeof hash !== "string" || !sections.has(hash)) return;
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
          title="Fora de Ordem · Arquivo, rankings, gráficos e metodologia"
          referrerPolicy="origin"
          className="block h-[90dvh] w-full border-0"
        />
      )}
      <noscript>
        <p className="mx-auto max-w-7xl px-4 py-4">
          Active o JavaScript para consultar o arquivo interactivo ou consulte os{" "}
          <a className="underline" href="https://debates.parlamento.pt/">
            Diários da Assembleia
          </a>
          .
        </p>
      </noscript>
    </>
  );
}
