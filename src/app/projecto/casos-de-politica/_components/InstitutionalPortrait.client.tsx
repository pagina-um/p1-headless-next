"use client";

import Image from "next/image";
import { useState } from "react";

export function InstitutionalPortrait({
  localSrc,
  src,
  archiveSrc,
  name,
}: {
  localSrc?: string;
  src: string;
  archiveSrc?: string;
  name: string;
}) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const currentSrc = [localSrc, src, archiveSrc].find((url) => url && !failedUrls.includes(url));
  if (!currentSrc) return null;
  return (
    <Image
      key={currentSrc}
      src={currentSrc}
      alt={`Fotografia de ${name}`}
      fill
      unoptimized
      sizes="160px"
      className="bg-white object-contain"
      onError={() => setFailedUrls((urls) => [...urls, currentSrc])}
    />
  );
}
