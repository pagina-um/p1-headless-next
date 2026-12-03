"use client";

import Image from "next/image";
import { useState } from "react";

export function InstitutionalPortrait({ src, name }: { src: string; name: string }) {
  const [failedSource, setFailedSource] = useState<string>();
  if (failedSource === src) return null;
  return (
    <Image
      src={src}
      alt={`Fotografia de ${name}`}
      fill
      unoptimized
      sizes="160px"
      className="bg-white object-contain"
      onError={() => setFailedSource(src)}
    />
  );
}
