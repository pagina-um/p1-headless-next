import { CulturaClicks } from "./CulturaClicks";
import { VideoEditor } from "@/components/video/VideoEditor";
import { videoLibrary } from "@/video/store";
import { Activity, LayoutDashboard, ExternalLink } from "lucide-react";
import Link from "next/link";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { ADMIN_PASSWORD, ADMIN_USERNAME } from "@/services/config";
import { headers } from "next/headers";
import { historiasMeta } from "@/historias/registry";

async function verifyBasicAuth() {
  const headersList = await headers();
  const authorization = headersList.get("authorization");

  if (!authorization) {
    // Send 401 to trigger browser's basic auth prompt
    return new Response("Unauthorized", {
      status: 401,
      headers: { "WWW-Authenticate": "Basic" },
    });
  }

  // Verify credentials match your middleware
  const [scheme, encoded] = authorization.split(" ");
  if (!encoded || scheme !== "Basic") {
    return new Response("Invalid credentials", { status: 401 });
  }

  const buffer = Buffer.from(encoded, "base64");
  const [username, password] = buffer.toString().split(":");

  if (password !== ADMIN_PASSWORD || username !== ADMIN_USERNAME) {
    return new Response("Invalid credentials", { status: 401 });
  }
}

export default async function AdminPage() {
  if (process.env.NODE_ENV === "production") verifyBasicAuth();
  return (
    <main className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-4 flex flex-wrap items-stretch gap-2">
        <Link href="/admin/datapolis" prefetch={false} className="inline-flex items-center bg-red-800 hover:bg-red-900 text-white px-4 py-2">DATAPOLIS · Central de actualizações</Link>
        <Link href="/admin/datapolis/cliques" prefetch={false} className="inline-flex items-center gap-2 bg-blue-800 hover:bg-blue-900 text-white px-4 py-2">
          <Activity aria-hidden size={17} />
          DATAPOLIS · Cliques na barra azul
        </Link>
        <a href="/admin/datapolis/controlo/abrir" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-teal-800 hover:bg-teal-900 text-white px-4 py-2">
          <LayoutDashboard aria-hidden size={17} />
          DATAPOLIS · Painel de controlo
          <ExternalLink aria-hidden size={15} />
        </a>
        <Link href="/admin/datapolis/controlo" prefetch={false} className="inline-flex items-center gap-2 border border-teal-800 bg-white px-4 py-2 font-semibold text-teal-900 hover:bg-teal-50">
          <Activity aria-hidden size={17} />
          Fila em directo
        </Link>
      </div>
      <div className="mb-4"><Link href="/admin/exportacao-editorial" prefetch={false} className="inline-flex items-center bg-gray-900 hover:bg-gray-700 text-white px-4 py-2">Exportação editorial · Revistas</Link></div>
      <div className="mb-4"><Link href="/admin/revistas" prefetch={false} className="inline-flex items-center bg-gray-900 hover:bg-gray-700 text-white px-4 py-2">Gerir revistas digitais</Link></div>
      <div className="mb-4"><Link href="/admin/video" prefetch={false} className="inline-flex items-center bg-gray-900 hover:bg-gray-700 text-white px-4 py-2">Vídeos em destaque · Cliques</Link></div>
      <CulturaClicks />
      <VideoEditor videos={await videoLibrary(true).catch(() => undefined)}>
        <AdminPanel showPromotions historias={historiasMeta()} />
      </VideoEditor>
    </main>
  );
}
