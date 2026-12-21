import Link from "next/link";
import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { loadGridStateRedis } from "@/services/redis";
import { hasVideoSlot, withVideoBlock } from "@/video/layout";
import { videoLibrary, videoClicks } from "@/video/store";
import { clickField, youtubeLink, type VideoSlot } from "@/video/model";
import { VideoBlock } from "@/components/video/VideoBlock";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Vídeos em destaque | PÁGINA UM",
  robots: { index: false, follow: false },
};

const messages: Record<string, string> = {
  criado:
    "Vídeo criado. Para o publicar, abra a grelha e escolha Adicionar conteúdo → Blocos Estáticos → Vídeos em destaque. Seleccione o título, arraste o bloco e clique em «Guardar Layout».",
  guardado: "Alterações guardadas.",
  erro: "Não foi possível guardar o vídeo. Tente de novo.",
  invalido: "Indique um título e uma ligação válida para um vídeo do YouTube.",
  previsualizacao:
    "A gravação está desactivada neste ambiente de pré-visualização.",
};

function VideoForm({ video }: { video?: VideoSlot }) {
  const field =
    "mt-1 block w-full rounded border border-stone-400 p-2 text-base";
  return (
    <form
      className="min-w-0 space-y-3"
      action="/admin/video/guardar"
      method="post"
    >
      <input type="hidden" name="slot" value={video?.slot ?? "new"} />
      <label className="block">
        Título
        <input
          className={field}
          name="title"
          defaultValue={video?.title}
          maxLength={90}
          required
        />
      </label>
      <label className="block">
        Ligação do YouTube
        <input
          className={field}
          type="url"
          name="url"
          defaultValue={video ? youtubeLink(video.id) : ""}
          placeholder="https://www.youtube.com/watch?v=…"
          required
          maxLength={1024}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          name="enabled"
          type="checkbox"
          defaultChecked={video?.enabled ?? true}
        />
        Mostrar quando o bloco estiver na grelha
      </label>
      <button
        className="rounded bg-stone-900 px-4 py-2 font-semibold text-white"
        type="submit"
      >
        {video ? "Guardar alterações" : "Criar vídeo"}
      </button>
    </form>
  );
}

export default async function VideoAdmin({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  if (editorialExportAuth(await headers()) !== "ok")
    return <p>Acesso reservado à administração.</p>;
  const [videos, counts, grid] = await Promise.all([
    videoLibrary(true).catch(() => null),
    videoClicks().catch(() => null),
    loadGridStateRedis().catch(() => null),
  ]);
  if (!videos)
    return (
      <p>Não foi possível consultar os vídeos. Nenhuma alteração foi feita.</p>
    );
  const blocks = grid ? withVideoBlock(grid).blocks : null;
  const status = (await searchParams).estado || "";
  return (
    <main className="mx-auto max-w-5xl space-y-5 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin"
          prefetch={false}
          className="font-semibold text-primary-dark underline"
        >
          ‹ Abrir a grelha da página inicial
        </Link>
        <a
          href="/admin/video"
          className="text-sm font-bold text-primary-dark underline"
        >
          Actualizar contagens
        </a>
      </div>
      <h1 className="font-serif text-3xl font-bold">Vídeos em destaque</h1>
      {Object.prototype.hasOwnProperty.call(messages, status) && (
        <p role="status" className="border-l-4 border-primary bg-stone-100 p-3">
          {messages[status]}
        </p>
      )}
      <details className="rounded border border-stone-300 bg-stone-50 p-4">
        <summary className="cursor-pointer font-bold text-primary-dark">
          Adicionar vídeo
        </summary>
        <p className="my-3 text-sm">
          Depois de criar o vídeo, adicione o respectivo bloco em «Blocos
          Estáticos» na grelha da página inicial.
        </p>
        <VideoForm />
      </details>
      <p className="text-sm text-stone-600">
        Cada bloco conta os cliques na ligação para o vídeo escolhido. A mudança
        de lugar conserva a contagem. Se trocar a ligação por outro vídeo, passa
        a ver a contagem desse vídeo no mesmo bloco. As pré-visualizações ficam
        excluídas.
      </p>
      {videos.map((video) => {
        const n = counts?.get(clickField(video.slot, video.id)) ?? 0;
        const placed = blocks ? hasVideoSlot(blocks, video.slot) : null;
        return (
          <section
            key={video.slot}
            className="rounded border border-stone-300 p-4 md:p-5"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="min-w-0 break-words font-serif text-xl font-bold">
                {video.title}
              </h2>
              <span className="rounded bg-stone-100 px-3 py-1 text-sm font-bold">
                {!video.enabled
                  ? "Oculto"
                  : placed === null
                    ? "Posição por confirmar"
                    : placed
                      ? "Na grelha"
                      : "Por colocar na grelha"}
              </span>
            </div>
            <div className="grid gap-5 md:grid-cols-2">
              <div className="min-w-0">
                <div className="lg:h-44">
                  <VideoBlock video={video} preview />
                </div>
                <p className="mt-3 text-lg font-bold tabular-nums">
                  {counts
                    ? "Cliques neste vídeo: " + n.toLocaleString("pt-PT")
                    : "Contagem indisponível"}
                </p>
              </div>
              <VideoForm video={video} />
            </div>
          </section>
        );
      })}
    </main>
  );
}
