"use client";

import { useEffect, useRef } from "react";
import { pharmacovigilanceSite } from "@/projectos/farmacovigilancia";

function reportWidth(frame: HTMLIFrameElement) {
  frame.contentWindow?.postMessage(
    { type: "farmacovigilancia:largura", width: frame.clientWidth },
    pharmacovigilanceSite
  );
}

export function Consulta({ title }: { title: string }) {
  const ref = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const frame = ref.current;
    if (!frame || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => reportWidth(frame));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  return (
    <iframe
      ref={ref}
      src={`${pharmacovigilanceSite}/?embed=1`}
      title={title}
      className="block h-[90dvh] w-full border-0"
      onLoad={(event) => reportWidth(event.currentTarget)}
    />
  );
}
