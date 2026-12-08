import type { NextRequest } from "next/server";
import { getProjecto, projectoHref } from "@/projectos/registry";

const destination = projectoHref(getProjecto("atlas-demografico"));

export function GET(request: NextRequest) {
  return new Response(null, {
    status: 308,
    headers: { Location: destination + request.nextUrl.search },
  });
}
