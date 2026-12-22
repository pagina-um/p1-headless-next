import "server-only";
import { timingSafeEqual } from "node:crypto";
import { editorialExportAuth } from "@/services/editorial-export-auth";
import {
  ADMIN_CULTURA_PASSWORD,
  ADMIN_CULTURA_USERNAME,
} from "@/services/config";

// Each route supplies its own fixed desk. A request cannot choose the credentials or catalogue.
export type Desk = "semanal" | "cultura" | "principal-cultura";
export function deskConfig(desk: Desk) {
  const home = desk === "cultura" ? "/admin-cultura" : "/admin";
  const admin =
    home + "/revistas" + (desk === "principal-cultura" ? "/cultura" : "");
  const stats = (desk === "cultura" ? home : admin) + "/estatisticas";
  return { home, admin, stats, cultura: desk !== "semanal" };
}
export function deskAuth(
  headers: Headers,
  desk: Desk
): "ok" | "denied" | "unconfigured" {
  if (desk !== "cultura") return editorialExportAuth(headers);
  if (!ADMIN_CULTURA_USERNAME || !ADMIN_CULTURA_PASSWORD) return "unconfigured";
  const expected = Buffer.from(
    "Basic " +
      Buffer.from(
        ADMIN_CULTURA_USERNAME + ":" + ADMIN_CULTURA_PASSWORD
      ).toString("base64")
  );
  const actual = Buffer.from(headers.get("authorization") || "");
  return expected.length === actual.length && timingSafeEqual(expected, actual)
    ? "ok"
    : "denied";
}
