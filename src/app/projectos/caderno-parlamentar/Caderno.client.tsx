"use client";

import { useEffect, useRef, useState } from "react";

const origin = "https://caderno-parlamentar.pav-1969.chatgpt.site";

function isFragment(value: unknown): value is string {
  return typeof value === "string" && (value === "" || value.startsWith("#"));
}

export function Caderno() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [source, setSource] = useState("");
  const [height, setHeight] = useState<number>();
  const [fragment, setFragment] = useState("");

  useEffect(() => {
    const show = () => {
      const hash = window.location.hash;
      setFragment(hash);
      frame.current?.contentWindow?.postMessage(
        { type: "caderno:show", hash },
        origin
      );
    };

    function receive(event: MessageEvent) {
      const element = frame.current;
      if (
        !element ||
        event.origin !== origin ||
        event.source !== element.contentWindow
      )
        return;
      const message = event.data;
      if (!message || typeof message !== "object") return;
      if (message.type === "caderno:ready") {
        show();
        return;
      }
      if (message.type === "caderno:height") {
        if (Number.isSafeInteger(message.height) && message.height > 0)
          setHeight(message.height);
        return;
      }
      if (!isFragment(message.hash)) return;
      if (
        message.type !== "caderno:open" &&
        message.type !== "caderno:location"
      )
        return;
      const hash = message.hash === "#idp" ? "" : message.hash;
      const changed = window.location.hash !== hash;
      const sectionChanged =
        window.location.hash.split("?")[0] !== hash.split("?")[0];
      if (changed) {
        const url = new URL(window.location.href);
        url.hash = hash;
        if (message.type === "caderno:open") {
          window.history.pushState(window.history.state, "", url);
        } else {
          window.history.replaceState(window.history.state, "", url);
        }
        setFragment(hash);
      }
      if (message.type === "caderno:open") show();
      if (
        changed &&
        sectionChanged &&
        element.getBoundingClientRect().top < 0
      ) {
        element.scrollIntoView({ block: "start" });
      }
    }

    window.addEventListener("message", receive);
    window.addEventListener("hashchange", show);
    window.addEventListener("popstate", show);
    setFragment(window.location.hash);
    setSource(origin + "/?paginaum=1" + window.location.hash);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("hashchange", show);
      window.removeEventListener("popstate", show);
    };
  }, []);

  return (
    <>
      {source && (
        <iframe
          ref={frame}
          src={source}
          title="Caderno Parlamentar · Classificação do IDP, fichas e fontes"
          referrerPolicy="origin"
          className="block h-[85svh] w-full scroll-mt-24 border-0"
          style={height ? { height } : undefined}
        />
      )}
      <noscript>
        <p className="mx-auto max-w-7xl px-4 py-4">
          Active o JavaScript para pesquisar no Caderno Parlamentar ou{" "}
          <a
            href={origin + "/data/idp/classificacao.csv"}
            className="underline"
          >
            descarregue a classificação em CSV
          </a>
          .
        </p>
      </noscript>
      <nav
        aria-label="Acesso à edição e aos dados"
        className="mx-auto flex max-w-7xl flex-wrap gap-x-6 gap-y-2 px-4 py-4 text-sm text-stone-700"
      >
        <a
          href={origin + "/" + fragment}
          target="_blank"
          rel="noopener noreferrer"
          className="underline"
        >
          Abrir o Caderno numa janela própria
        </a>
      </nav>
    </>
  );
}
