import { useGrid } from "../ui/GridContext";
import { useEditorVideos } from "../video/VideoEditor";
import Link from "next/link";
import { hasVideoSlot } from "@/video/layout";
import React from "react";
import { isShopPromoType, isLegacyBookPromo } from "@/config/shopPromos";
import { Layout, Play, Mail, Plus, Handshake, Palette, Facebook, FolderSearch, Newspaper, BookOpen, ShoppingBag } from "lucide-react";
import { STATIC_BLOCKS } from "../../constants/blocks";
import type { StaticBlockType } from "../../types";

interface StaticBlockCreatorProps {
  onCreateBlock: (title: StaticBlockType, slot?: string) => void;
}

export function StaticBlockCreator({ onCreateBlock }: StaticBlockCreatorProps) {
  const { gridState, isHomepage, isCultura, canAddCulturaFacebook } = useGrid();
  const hasCultura = gridState?.blocks.some(
    b => b.blockType === "static" && b.type === "culturaBanner"
  );
  const isPlaced = (type: StaticBlockType) =>
    (type === "culturaBanner" && hasCultura) ||
    (type === "revistaCultura" && gridState?.blocks.some(b => b.blockType === "static" && b.type === type));
  const videos = useEditorVideos();
  const blocks = Object.values(STATIC_BLOCKS).filter(
    block => block.type !== "videoDestaque" && !isLegacyBookPromo(block.type) &&
      (isHomepage || (block.type !== "memoriaVertical" && block.type !== "memoriaHorizontal")) &&
      (block.type !== "revistaCultura" || isCultura) &&
      (block.type !== "culturaBanner" || isHomepage) &&
      (block.type !== "culturaFacebook" || canAddCulturaFacebook)
  );
  return (
    <div>
      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
        <Layout className="w-5 h-5" />
        Blocos Estáticos
      </h3>

      <div className="grid gap-3">
        {videos && (
          <section className="space-y-2 border border-stone-200 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="flex items-center gap-2 font-semibold">
                <Play className="h-4 w-4 text-primary" /> Vídeos em destaque
              </h4>
              <Link href="/admin/video" prefetch={false} className="text-sm font-bold text-primary-dark underline">
                Gerir ou criar vídeo
              </Link>
            </div>
            {videos.map(video => {
              const placed = hasVideoSlot(gridState?.blocks ?? [], video.slot);
              return (
                <button key={video.slot} type="button" disabled={placed || !video.enabled}
                  onClick={() => onCreateBlock("videoDestaque", video.slot)}
                  className="flex w-full items-center justify-between gap-3 bg-gray-50 p-3 text-left hover:bg-gray-100 disabled:text-stone-500">
                  <span className="min-w-0 break-words font-medium">{video.title}</span>
                  <span className="shrink-0 rounded-full bg-white px-2 py-1 text-xs">
                    {placed ? "Já na grelha" : video.enabled ? "+ Adicionar" : "Oculto"}
                  </span>
                </button>
              );
            })}
          </section>
        )}
        {blocks.map((block) => (
          <button
            key={block.type}
            disabled={isPlaced(block.type)}
            onClick={() => onCreateBlock(block.type)}
            className="flex items-start gap-4 p-4 bg-gray-50  hover:bg-gray-100 transition-colors text-left group"
          >
            <div className="mt-1">
              {block.type === "newsletter" ? (
                <Mail className="w-5 h-5 text-primary" />
              ) : block.type === "donation" ? (
                <Handshake className="w-5 h-5 text-primary" />
              ) : block.type === "revistaCultura" ? (
                <BookOpen className="w-5 h-5 text-primary-dark" />
              ) : block.type === "culturaBanner" ? (
                <Palette className="w-5 h-5 text-amber-700" />
              ) : block.type === "culturaFacebook" ? (
                <Facebook className="w-5 h-5 text-[#1877f2]" />
              ) : isShopPromoType(block.type) ? (
                block.type.startsWith("shopStore")
                  ? <ShoppingBag className="w-5 h-5 text-primary" />
                  : <BookOpen className="w-5 h-5 text-primary-dark" />
              ) : block.type === "projecto" ? (
                <FolderSearch className="w-5 h-5 text-teal-700" />
              ) : block.type === "historias" ? (
                <Newspaper className="w-5 h-5 text-primary-dark" />
              ) : (
                <Layout className="w-5 h-5 text-gray-500" />
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-medium">{block.title}</h4>
                <span className="text-xs px-2 py-1 bg-white rounded-full flex items-center gap-1 text-gray-600 group-hover:bg-gray-200 transition-colors">
                  {isPlaced(block.type) ? "Já na grelha" : (
                    <><Plus className="w-3 h-3" /> Adicionar</>
                  )}
                </span>
              </div>
              <p className="text-sm text-gray-600 mt-1">{block.content}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
