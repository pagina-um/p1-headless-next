import { ADMIN_PASSWORD, ADMIN_USERNAME } from "./config";

export const EDITORIAL_EXPORT_HEADERS = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "Vary": "Authorization",
};

function equal(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  }
  return diff === 0;
}

// Fail closed in every environment. The main admin credentials alone apply.
export function editorialExportAuth(headers: Headers): "ok" | "denied" | "unconfigured" {
  if (!ADMIN_USERNAME || !ADMIN_PASSWORD) return "unconfigured";
  const value = headers.get("authorization") || "";
  const match = /^Basic ([A-Za-z0-9+/=]+)$/i.exec(value);
  if (!match || match[1].length > 4096) return "denied";
  try {
    const bytes = Uint8Array.from(atob(match[1]), c => c.charCodeAt(0));
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return equal(decoded, ADMIN_USERNAME + ":" + ADMIN_PASSWORD) ? "ok" : "denied";
  } catch {
    return "denied";
  }
}

export function editorialExportDenied(status: "denied" | "unconfigured") {
  return new Response(status === "unconfigured" ? "Acesso não configurado." : "Acesso reservado à administração.", {
    status: status === "unconfigured" ? 503 : 401,
    headers: {
      ...EDITORIAL_EXPORT_HEADERS,
      ...(status === "denied" ? { "WWW-Authenticate": 'Basic realm="Admin Area", charset="UTF-8"' } : {}),
    },
  });
}
