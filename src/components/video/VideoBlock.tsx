"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import {
  anniversary,
  youtubeLink,
  type FeaturedVideo,
  type VideoSlot,
} from "@/video/model";

export function VideoBlock({
  video,
  preview = false,
}: {
  video: VideoSlot;
  preview?: boolean;
}) {
  function record() {
    if (preview) return;
    // Keep navigation native and independent of analytics, including on mobile.
    const query = new URLSearchParams({ id: video.id, slot: video.slot });
    void fetch("/video/clique?" + query, {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      referrerPolicy: "origin",
    }).catch(() => {});
  }

  return (
    <a
      href={youtubeLink(video.id)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={video.title + " — Ver no YouTube (abre num novo separador)"}
      onClick={record}
      onAuxClick={(e) => {
        if (e.button === 1) record();
      }}
      className="group flex min-w-0 items-center justify-center overflow-hidden rounded-md border border-[#d9d3cb] bg-[#f3f1ed] shadow-sm transition-colors hover:border-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary lg:h-full"
    >
      <VideoArtwork video={video} />
    </a>
  );
}

export function VideoArtwork({ video }: { video: FeaturedVideo }) {
  return video.id === anniversary.id && video.title === anniversary.title ? (
    <Image
      src="/video/cinco-anos.jpg"
      alt="PÁGINA UM — Cinco anos em três minutos. Ver no YouTube"
      width={1530}
      height={600}
      draggable={false}
      unoptimized
      className="block h-auto w-full object-contain transition-opacity group-hover:opacity-90 lg:h-full"
    />
  ) : (
    <div className="flex min-w-0 items-center gap-3 p-4">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-white">
        <Play size={22} fill="currentColor" aria-hidden />
      </span>
      <div className="min-w-0">
        <h2 className="line-clamp-3 break-words font-serif text-lg font-bold leading-tight text-stone-900">
          {video.title}
        </h2>
        <span className="mt-2 block text-sm font-bold text-primary-dark">
          Ver no YouTube ↗
        </span>
      </div>
    </div>
  );
}
