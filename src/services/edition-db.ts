import "server-only";
import { sendQueries } from "./edition-driver";

export async function editionDb(...queries: Parameters<typeof sendQueries>[2]) {
  return sendQueries(process.env.MYSQL_TURSO_DATABASE_URL || "",
    process.env.MYSQL_TURSO_AUTH_TOKEN?.trim() || "", queries);
}
