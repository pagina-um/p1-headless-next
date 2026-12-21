import Link from "next/link";
import { headers } from "next/headers";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import { videoSettings, videoClicks } from "@/video/store";
import { youtubeLink } from "@/video/model";
import { VideoBlock } from "@/components/video/VideoBlock";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Vídeo em destaque | PÁGINA UM",
  robots: { index: false, follow: false },
};

const messages: Record<string, string> = {
  guardado:
    "Alterações guardadas. A página inicial será actualizada na próxima consulta.",
  erro: "Não foi possível guardar. Confirme a configuração antes de tentar de novo.",
  invalido: "Indique um título e uma ligação válida para um vídeo do YouTube.",
  previsualizacao:
    "A gravação está desactivada neste ambiente de pré-visualização.",
};

export default async function VideoAdmin({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  if (editorialExportAuth(await headers()) !== "ok")
    return <p>Acesso reservado à administração.</p>;
  const video = await videoSettings(true).catch(() => null);
  if (!video)
    return (
      <p>
        Não foi possível consultar a configuração. Nenhuma alteração foi feita.
      </p>
    );
  const clicks = await videoClicks(video.id).catch(() => null);
  const status = (await searchParams).estado || "";
  const field =
    "mt-2 block w-full rounded border border-stone-400 p-2 text-base";
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <Link href="/admin" className="font-semibold text-primary-dark">
        ‹ Administração
      </Link>
      <h1 className="my-4 font-serif text-3xl font-bold">Vídeo em destaque</h1>
      {Object.prototype.hasOwnProperty.call(messages, status) && (
        <p role="status" className="mb-4 bg-stone-100 p-3">
          {messages[status]}
        </p>
      )}
      <div className="grid gap-8 md:grid-cols-2">
        <form
          className="min-w-0 space-y-5"
          action="/admin/video/guardar"
          method="post"
        >
          <label className="block">
            Título
            <input
              className={field}
              name="title"
              defaultValue={video.title}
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
              defaultValue={youtubeLink(video.id)}
              required
              maxLength={1024}
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              name="enabled"
              type="checkbox"
              defaultChecked={video.enabled}
            />
            Mostrar na página inicial
          </label>
          <p className="text-sm text-stone-600">
            Na <Link href="/admin" className="underline">grelha da página inicial</Link>,
            arraste o bloco «Vídeo em destaque» e escolha «Guardar Layout».
            Se o tiver retirado, volte a adicioná-lo em «Blocos Estáticos».
            Ao substituir o vídeo ou o
            título, a imagem do aniversário dá lugar ao novo título e ao botão
            de reprodução.
          </p>
          <button
            className="rounded bg-stone-900 px-4 py-3 font-semibold text-white"
            type="submit"
          >
            Guardar alterações
          </button>
        </form>
        <section className="min-w-0">
          <h2 className="mb-3 font-serif text-xl font-bold">
            {video.enabled ? "Activo" : "Oculto"}
          </h2>
          <div className="lg:h-44"><VideoBlock video={video} preview /></div>
          <p className="mt-5 text-lg font-bold">
            {clicks === null
              ? "Contagem indisponível"
              : "Cliques neste vídeo: " + clicks.toLocaleString("pt-PT")}
          </p>
          <p className="mt-2 text-sm text-stone-600">
            Contamos cliques na página inicial. As visualizações são medidas
            pelo YouTube. Os testes neste painel ficam excluídos.
          </p>
          <a
            href="/admin/video"
            className="mt-3 inline-block font-semibold text-primary-dark underline"
          >
            Actualizar contagem
          </a>
        </section>
      </div>
    </main>
  );
}
