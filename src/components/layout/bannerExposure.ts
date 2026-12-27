// Merely rendering, rotating or scrolling past the banner sends nothing.
export function reportProjectClick(slug: string) {
  try {
    void fetch("/datapolis/barra/clique?projecto=" + encodeURIComponent(slug), {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "origin",
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Following the link must not depend on the counter.
  }
}
