import { recordCulturaClick } from "@/cultura/clicks";

const bots =
  /bot\b|crawler|spider|preview|headless|curl\/|wget\/|lighthouse|python-requests|facebookexternalhit|monitoring|^node$|^undici$/i;

function isHomepageClick(request: Request) {
  const { origin } = new URL(request.url);
  const h = request.headers;
  const agent = h.get("user-agent");
  return (
    process.env.VERCEL_ENV === "production" &&
    request.method === "POST" &&
    ["https://paginaum.pt", "https://www.paginaum.pt"].includes(origin) &&
    h.get("origin") === origin &&
    h.get("referer") === origin + "/" &&
    (!h.has("sec-fetch-site") || h.get("sec-fetch-site") === "same-origin") &&
    ![
      "purpose",
      "sec-purpose",
      "x-purpose",
      "next-router-prefetch",
      "authorization",
    ].some((name) => h.has(name)) &&
    agent &&
    !bots.test(agent)
  );
}

export async function POST(request: Request) {
  if (isHomepageClick(request)) {
    try {
      await recordCulturaClick();
    } catch {
      console.error("Cultura counter unavailable");
    }
  }
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
