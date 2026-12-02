import { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "AhrefsBot",
        disallow: "/",
      },
      {
        userAgent: "SemrushBot",
        disallow: "/",
      },
      {
        userAgent: "MJ12bot",
        disallow: "/",
      },
      {
        userAgent: "DotBot",
        disallow: "/",
      },
      {
        userAgent: "*",
        allow: "/",
        // Paginated archives (?page=N&after=cursor) are rendered live from
        // WordPress on every request; crawlers walking them overloaded the
        // backend. Articles are reachable through the sitemap.
        disallow: ["/admin", "/*?page=", "/*&page=", "/*?after=", "/*&after="],
      },
    ],
    sitemap: "https://paginaum.pt/sitemap.xml",
  };
}
