"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { FeaturedVideo } from "@/video/model";
import { VideoArtwork } from "./VideoBlock";

const EditorVideo = createContext<FeaturedVideo | null | undefined>(undefined);

export function VideoEditor({
  video,
  children,
}: {
  video: FeaturedVideo | null;
  children: ReactNode;
}) {
  return <EditorVideo.Provider value={video}>{children}</EditorVideo.Provider>;
}

export function useEditorVideo() {
  return useContext(EditorVideo);
}

export function VideoGridCard() {
  const video = useEditorVideo();
  return (
    <div className="pointer-events-none flex h-full select-none flex-col overflow-hidden rounded-md bg-stone-100">
      <span className="px-8 py-1 text-center text-xs font-bold text-stone-700">
        Vídeo em destaque
      </span>
      {video ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <VideoArtwork video={video} />
        </div>
      ) : (
        <p className="m-auto p-2 text-sm">Vídeo oculto ou indisponível</p>
      )}
    </div>
  );
}
