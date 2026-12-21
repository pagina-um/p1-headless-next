// One random token for a single rendering, never shared across projects,
// stored in the browser or added to the destination URL.
export function createExposure(slug: string) {
  let token = "";
  let shown = false;
  let firstSent = 0;

  function report(event: "view" | "click") {
    try {
      if (!token) {
        firstSent = Date.now();
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        token = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(
          ""
        );
      }
      // After the receipt expires, retain late clicks in the all-clicks
      // report without inferring an extra appearance.
      const late = event === "click" && Date.now() - firstSent >= 22 * 3600000;
      void fetch(
        "/datapolis/barra/clique?projecto=" +
          encodeURIComponent(slug) +
          (late ? "" : "&evento=" + event),
        {
          method: "POST",
          credentials: "omit",
          referrerPolicy: "origin",
          keepalive: true,
          body: late ? undefined : token,
        }
      ).catch(() => {});
    } catch {
      // Analytics must not interfere with the ordinary anchor.
    }
  }

  return {
    visible() {
      if (shown) return;
      shown = true;
      report("view");
    },
    click() {
      // A quick click can precede the observer. The server counts the
      // appearance when it sees either event first.
      shown = true;
      report("click");
    },
  };
}

export function observeExposure(
  link: HTMLAnchorElement,
  exposure: ReturnType<typeof createExposure>
) {
  let active = true;
  let observer: IntersectionObserver | undefined;
  let inView = false;
  function stop() {
    active = false;
    observer?.disconnect();
    document.removeEventListener("visibilitychange", check);
    window.removeEventListener("scroll", check);
    window.removeEventListener("resize", check);
  }
  function check() {
    if (!active || document.visibilityState !== "visible") return;
    if (!observer) {
      const r = link.getBoundingClientRect();
      const width = Math.max(
        0,
        Math.min(window.innerWidth, r.right) - Math.max(0, r.left)
      );
      const height = Math.max(
        0,
        Math.min(window.innerHeight, r.bottom) - Math.max(0, r.top)
      );
      inView = width * height > 0 && width * height >= (r.width * r.height) / 2;
    }
    if (inView) {
      stop();
      exposure.visible();
    }
  }
  document.addEventListener("visibilitychange", check);
  if (typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inView = entry.isIntersecting && entry.intersectionRatio >= 0.5;
          check();
        }
      },
      { threshold: 0.5 }
    );
    observer.observe(link);
  } else {
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    check();
  }
  return stop;
}
