import { createHash } from "node:crypto";
import edition from "./edicao.json";

export const dynamic = "force-static";

// Trusted, frozen release of the Atlas. Build a static document with no
// request-specific data, remote scripts, session checks or external frames.
export function GET() {
  const scriptHash = createHash("sha256")
    .update(edition.script)
    .digest("base64");
  const document = edition.shell
    .replace("<!--atlas-css-->", () => "<style>" + edition.style + "</style>")
    .replace("<!--atlas-js-->", () => "<script>" + edition.script + "</script>");

  return new Response(document, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": [
        "default-src 'none'",
        "script-src 'sha256-" + scriptHash + "'",
        "style-src 'unsafe-inline'",
        "connect-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
      ].join("; "),
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "X-Robots-Tag": "noindex, follow",
    },
  });
}
