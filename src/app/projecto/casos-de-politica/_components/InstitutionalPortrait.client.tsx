"use client";

import Image from "next/image";
import { useState } from "react";

export function InstitutionalPortrait({
  src,
  archiveSrc,
  name,
}: {
  src: string;
  archiveSrc?: string;
  name: string;
}) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const currentSrc = failedUrls.includes(src) ? archiveSrc : src;
  if (!currentSrc || failedUrls.includes(currentSrc)) return null;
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
