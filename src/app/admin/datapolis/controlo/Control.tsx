"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import { ExternalLink, LayoutDashboard, Activity } from "lucide-react";
import Panel from "../Painel";

const button =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-stone-300 bg-white px-3 py-2 font-semibold hover:border-teal-700 aria-pressed:border-teal-800 aria-pressed:bg-teal-800 aria-pressed:text-white";

export default function Control({
  site,
  projects,
  reasons,
}: ComponentProps<typeof Panel> & { site: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [queue, setQueue] = useState(!site);
  const [query, setQuery] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    function focusProject(slug: unknown) {
      const match = projects.find((p) => p.slug === slug);
      if (!match) return;
      setQuery(match.title);
      setQueue(true);
    }
    if (!attempt)
      focusProject(new URLSearchParams(location.search).get("fila"));
    if (!site) return;
    // The private site can select a project. No message can submit an operation.
    const ping = setInterval(() => {
      frame.current?.contentWindow?.postMessage(
        { type: "p1.datapolis.ping" },
        site
      );
    }, 500);
    const timeout = setTimeout(() => {
      clearInterval(ping);
      setBlocked(true);
      setQueue(true);
    }, 7500);
    function receive(event: MessageEvent) {
      if (
        !frame.current ||
        event.source !== frame.current.contentWindow ||
        event.origin !== site
      )
        return;
      if (event.data?.type === "p1.datapolis.ready") {
        clearInterval(ping);
        clearTimeout(timeout);
        setBlocked(false);
      } else if (event.data?.type === "p1.datapolis.queue") {
        focusProject(event.data.slug);
      }
    }
    window.addEventListener("message", receive);
    return () => {
      clearInterval(ping);
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
    };
  }, [site, projects, attempt]);

  return (
    <main className="mx-auto max-w-[1740px] px-3 py-5 text-stone-900 sm:px-7">
      <nav
        aria-label="Navegação da administração"
        className="mb-4 flex flex-wrap gap-3 text-sm underline"
      >
        <Link href="/admin" prefetch={false}>
          Voltar à administração
        </Link>
        <Link href="/admin/datapolis" prefetch={false}>
          Central de actualizações
        </Link>
      </nav>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t-4 border-teal-800 py-3">
        <h1 className="font-serif text-2xl font-bold">
          DataPolis · Verificações e histórico
        </h1>
        <div className="flex flex-wrap gap-2 text-sm">
          {site && (
            <button
              className={button}
              aria-pressed={!queue}
              onClick={() => {
                if (blocked) {
                  setBlocked(false);
                  setAttempt((n) => n + 1);
                }
                setQueue(false);
              }}
            >
              <LayoutDashboard size={16} aria-hidden />
              {blocked ? "Tentar abrir o painel" : "Painel de controlo"}
            </button>
          )}
          <button
            className={button}
            aria-pressed={queue}
            onClick={() => setQueue(true)}
          >
            <Activity size={16} aria-hidden />
            Fila em directo
          </button>
          {site && (
            <a
              className={button}
              href={site + "/"}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir painel em separado <ExternalLink size={16} aria-hidden />
            </a>
          )}
        </div>
      </div>
      {blocked && (
        <p
          role="status"
          className="rounded-md bg-amber-50 p-3 text-sm text-amber-950"
        >
          O painel privado não respondeu nesta janela. Abra o painel em
          separado, confirme a sessão do ChatGPT e volte a tentar. A fila do
          jornal continua disponível.
        </p>
      )}
      {!site && (
        <p role="status">
          O painel privado não está configurado neste ambiente. Pode consultar a
          fila do jornal.
        </p>
      )}
      {site && (
        <iframe
          ref={frame}
          key={attempt}
          title="Painel privado de controlo do DataPolis"
          src={site + "/"}
          referrerPolicy="no-referrer"
          hidden={queue}
          className="h-[calc(100dvh-9rem)] min-h-[580px] w-full rounded-md border border-stone-200"
        />
      )}
      {queue && (
        <section className="mx-auto max-w-6xl">
          <p className="mt-4 text-sm text-stone-600">
            Fila do jornal · Consulta a cada 30 segundos. Os pedidos de
            actualização exigem confirmação da rotina antes de serem dados como
            concluídos.
          </p>
          <Panel
            key={query}
            initialQuery={query}
            projects={projects}
            reasons={reasons}
          />
        </section>
      )}
    </main>
  );
}
