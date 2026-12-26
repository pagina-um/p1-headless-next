"use client";

import { useSyncExternalStore } from "react";
import { edicoes } from "@/projectos/datas";

let current = edicoes;
const listeners = new Set<() => void>();
let timer: number | undefined;
let pending = false;
let nextCheck = 0;

async function refresh() {
  if (document.hidden || pending || Date.now() < nextCheck) return;
  pending = true;
  try {
    const response = await fetch("/datapolis/actualizacoes");
    if (!response.ok) return;
    const dates = await response.json();
    const updated = { ...current };
    let changed = false;
    for (const [slug, value] of Object.entries(dates)) {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) continue;
      if (value > (current[slug] || "")) {
        updated[slug] = value;
        changed = true;
      }
    }
    if (changed) {
      current = updated;
      listeners.forEach(notify => notify());
    }
    nextCheck = Date.now() + 30000;
  } catch {
    // Conservar as últimas datas confirmadas se a ligação falhar.
  } finally {
    pending = false;
  }
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    void refresh();
    timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
  }
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    }
  };
}

export function DataActualizacao({ slug }: { slug: string }) {
  const dates = useSyncExternalStore(subscribe, () => current, () => edicoes);
  const date = dates[slug] || edicoes[slug];
  return (
    <span className="mt-2 block text-[13px] font-medium leading-5 text-stone-700 tabular-nums">
      {slug === "corpus" ? <>Gestão autónoma · Dados até <time dateTime="2024">2024</time></> :
        date ? <>Última actualização · <time dateTime={date}>{date.split("-").reverse().join("/")}</time></> :
          "Última actualização por confirmar"}
    </span>
  );
}
