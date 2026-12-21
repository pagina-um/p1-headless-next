import { useGrid } from "../ui/GridContext";
import { useEditorVideo } from "../video/VideoEditor";
import { isVideoBlock } from "@/video/layout";
import React from "react";
import { Layout, Play, Mail, Plus, Handshake, Palette, FolderSearch, Newspaper } from "lucide-react";
import { STATIC_BLOCKS } from "../../constants/blocks";
import type { StaticBlockType } from "../../types";

interface StaticBlockCreatorProps {
  onCreateBlock: (title: StaticBlockType) => void;
}

export function StaticBlockCreator({ onCreateBlock }: StaticBlockCreatorProps) {
  const { gridState } = useGrid();
  const canAddVideo = useEditorVideo() !== undefined;
  const hasVideo = gridState?.blocks.some(isVideoBlock);
  const blocks = Object.values(STATIC_BLOCKS).filter(
    block => canAddVideo || block.type !== "videoDestaque"
  );
  return (
    <div>
      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
        <Layout className="w-5 h-5" />
        Blocos Estáticos
      </h3>

      <div className="grid gap-3">
        {blocks.map((block) => (
          <button
            key={block.type}
            disabled={block.type === "videoDestaque" && hasVideo}
            onClick={() => onCreateBlock(block.type)}
            className="flex items-start gap-4 p-4 bg-gray-50  hover:bg-gray-100 transition-colors text-left group"
          >
            <div className="mt-1">
              {block.type === "videoDestaque" ? (
                <Play className="w-5 h-5 text-primary" />
              ) : block.type === "newsletter" ? (
                <Mail className="w-5 h-5 text-primary" />
              ) : block.type === "donation" ? (
                <Handshake className="w-5 h-5 text-primary" />
              ) : block.type === "culturaBanner" ? (
                <Palette className="w-5 h-5 text-amber-700" />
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
                  {block.type === "videoDestaque" && hasVideo ? "Já na grelha" : (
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
