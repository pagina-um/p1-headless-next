"use client";

import { ProjectoAccessBar } from "@/components/projectos/ProjectoAccessBar";
import { useEffect, useRef, useState } from "react";

const origin = "https://atlas-imigracao-pagina-um.pav-1969.chatgpt.site";
const validHash = (value: unknown): value is string =>
  typeof value === "string" &&
  (value === "" || /^#(?:panorama|concelhos|nacionalidades|trabalho|series|financiamento|fontes)(?:\?[^#\s]*)?$/.test(value));

export function Atlas() {
  const frame = useRef<HTMLIFrameElement>(null);
  const [source, setSource] = useState("");
  const [editionHash, setEditionHash] = useState("");
  const [height, setHeight] = useState<number>();
  const [delayed, setDelayed] = useState(false);

  useEffect(() => {
    let update = 0;
    const timer = window.setTimeout(() => setDelayed(true), 15000);
    const sendLocation = () => {
      const hash = validHash(window.location.hash) ? window.location.hash : "";
      setEditionHash(hash);
      frame.current?.contentWindow?.postMessage(
        { type: "imigracao:show", hash }, origin
      );
    };
    const headerHeight = () =>
      document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    const viewport = () => {
      update = 0;
      const element = frame.current;
      if (!element) return;
      const rect = element.getBoundingClientRect();
      const top = Math.max(0, headerHeight() - rect.top);
      const bottom = Math.min(rect.height, window.innerHeight - rect.top);
      if (bottom > top)
        element.contentWindow?.postMessage(
          { type: "imigracao:viewport", top, height: bottom - top }, origin
        );
    };
    const scheduleViewport = () => {
      if (!update) update = window.requestAnimationFrame(viewport);
    };
    const receive = (event: MessageEvent) => {
      const element = frame.current;
      if (!element || event.origin !== origin || event.source !== element.contentWindow) return;
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;
      switch (msg.type) {
        case "imigracao:ready":
          window.clearTimeout(timer);
          setDelayed(false);
          scheduleViewport();
          break;
        case "imigracao:height":
          if (Number.isSafeInteger(msg.height) && msg.height > 0) setHeight(msg.height);
          break;
        case "imigracao:location":
          if (!validHash(msg.hash)) break;
          setEditionHash(msg.hash);
          if (msg.hash !== window.location.hash) {
            const url = new URL(window.location.href);
            url.hash = msg.hash;
            if (msg.push === true) window.history.pushState(window.history.state, "", url);
            else window.history.replaceState(window.history.state, "", url);
          }
          break;
        case "imigracao:scroll":
          if (Number.isFinite(msg.top) && msg.top >= 0) {
            window.scrollTo({ top: window.scrollY + element.getBoundingClientRect().top +
              Math.min(msg.top, element.offsetHeight) - headerHeight() - 8 });
          }
          break;
      }
    };
    window.addEventListener("message", receive);
    window.addEventListener("hashchange", sendLocation);
    window.addEventListener("popstate", sendLocation);
    window.addEventListener("scroll", scheduleViewport, { passive: true });
    window.addEventListener("resize", scheduleViewport);
    const element = frame.current;
    const observer = new ResizeObserver(scheduleViewport);
    if (element) observer.observe(element);
    const hash = validHash(window.location.hash) ? window.location.hash : "";
    setEditionHash(hash);
    setSource(origin + "/?paginaum=1" + hash);
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(update);
      observer.disconnect();
      window.removeEventListener("message", receive);
      window.removeEventListener("hashchange", sendLocation);
      window.removeEventListener("popstate", sendLocation);
      window.removeEventListener("scroll", scheduleViewport);
      window.removeEventListener("resize", scheduleViewport);
    };
  }, []);

  return (
    <>
      <ProjectoAccessBar section="populacao" editionHref={origin + "/" + editionHash} />
      {delayed && (
        <p role="status" className="mx-auto max-w-7xl px-4 py-3 text-sm">
          A consulta está a demorar a abrir. Pode usar o botão &quot;Abrir à parte&quot;.
        </p>
      )}
      <iframe
        ref={frame}
        src={source || undefined}
        title="Atlas da Imigração em Portugal — concelhos, nacionalidades e séries históricas"
        referrerPolicy="origin"
        className="block h-[85svh] w-full border-0"
        style={height ? { height } : undefined}
      />
      <noscript>
        <p className="mx-auto max-w-7xl px-4 py-4">
          Active o JavaScript para explorar o Atlas ou{" "}
          <a className="underline" href={origin + "/dados.html"}>
            consulte as fontes e descarregue os dados
          </a>.
        </p>
      </noscript>
    </>
  );
}
