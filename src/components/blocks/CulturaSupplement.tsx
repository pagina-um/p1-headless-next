"use client";

import Image from "next/image";
import Link from "next/link";

function recordClick() {
  // The preview uses the same component. Only the public homepage counts.
  if (window.location.pathname !== "/") return;
  void fetch("/cultura/clique", {
    method: "POST",
    credentials: "omit",
    keepalive: true,
    referrer: window.location.origin + window.location.pathname,
    referrerPolicy: "same-origin",
  }).catch(() => {});
}

export function CulturaSupplement({
  isAdmin,
  compact,
}: {
  isAdmin: boolean;
  compact: boolean;
}) {
  const frame =
    "flex w-full min-w-0 items-center justify-center overflow-hidden rounded-md border border-[#d9d3cb] bg-[#fffcf6] px-3 shadow-sm";
  const padding = compact ? "py-1" : "py-2";
  const logo = (
    <Image
      src="/cultura/suplemento-cultura.webp"
      alt="Suplemento Cultura"
      width={1080}
      height={360}
      unoptimized
      draggable={false}
      className="pointer-events-none block h-full w-full select-none object-contain"
    />
  );

  if (isAdmin)
    return (
      <div className={`${frame} ${padding} pointer-events-none h-full`}>
        {logo}
      </div>
    );

  return (
    <Link
      href="/cultura"
      prefetch={false}
      onClick={recordClick}
      onAuxClick={(event) => {
        if (event.button === 1) recordClick();
      }}
      aria-label="Suplemento Cultura"
      className={`${frame} ${padding} h-28 transition-colors hover:border-primary hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:h-full`}
    >
      {logo}
    </Link>
  );
}
