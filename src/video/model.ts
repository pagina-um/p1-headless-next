export type FeaturedVideo = { id: string; title: string; enabled: boolean };

export const anniversary: FeaturedVideo = {
  id: "EW8MoEf5WBM",
  title: "Cinco anos em três minutos",
  enabled: true,
};

export function youtubeId(input: string): string | null {
  try {
    const url = new URL(input.trim());
    if (url.protocol !== "https:" || url.port || url.username || url.password)
      return null;
    const host = url.hostname;
    let id: string | null = null;
    if (host === "youtu.be") id = url.pathname.slice(1);
    if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v");
      else
        id =
          /^\/(?:shorts|embed|live)\/([\w-]{11})\/?$/.exec(url.pathname)?.[1] ??
          null;
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export function youtubeLink(id: string) {
  return "https://www.youtube.com/watch?v=" + encodeURIComponent(id);
}

export function parseVideo(value: unknown): FeaturedVideo {
  const item = value as Partial<FeaturedVideo> | null;
  if (
    !item ||
    typeof item.enabled !== "boolean" ||
    typeof item.id !== "string" ||
    !/^[\w-]{11}$/.test(item.id) ||
    typeof item.title !== "string" ||
    !item.title.trim() ||
    item.title.length > 90
  )
    throw new Error("Invalid featured video");
  return { id: item.id, title: item.title.trim(), enabled: item.enabled };
}

export const PRIMARY_SLOT = "main";
export type VideoSlot = FeaturedVideo & { slot: string };

export function validSlot(slot: string) {
  return slot === PRIMARY_SLOT || /^[a-f0-9]{32}$/.test(slot);
}

// The original block keeps the historic per-YouTube-ID hash field.
export function clickField(slot: string, id: string) {
  return slot === PRIMARY_SLOT ? id : slot + ":" + id;
}
