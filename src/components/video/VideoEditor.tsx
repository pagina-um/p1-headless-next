"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { Block } from "@/types";
import { videoForBlock } from "@/video/layout";
import type { VideoSlot } from "@/video/model";
import { VideoArtwork } from "./VideoBlock";

const EditorVideo = createContext<VideoSlot[] | undefined>(undefined);

export function VideoEditor({
  videos,
  children,
}: {
  videos: VideoSlot[] | undefined;
  children: ReactNode;
}) {
  return <EditorVideo.Provider value={videos}>{children}</EditorVideo.Provider>;
}

export function useEditorVideos() {
  return useContext(EditorVideo);
}

export function VideoGridCard({ block }: { block: Block }) {
  const video = videoForBlock(block, useEditorVideos());
  return (
    <div className="pointer-events-none flex h-full select-none flex-col overflow-hidden rounded-md bg-stone-100">
      <span className="px-8 py-1 text-center text-xs font-bold text-stone-700">
        {video?.enabled ? "Vídeo em destaque" : "Vídeo oculto ou indisponível"}
      </span>
      {video ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <VideoArtwork video={video} />
        </div>
      ) : (
        <p className="m-auto p-2 text-sm">Consulte o painel de vídeos.</p>
      )}
    </div>
  );
}
