import { createHash } from "node:crypto";
import { cases, documents, manifest, parties, people } from "../_lib/data";

export const dynamic = "force-static";

// This is evidence of the served edition, not proof of today's source review.
// No private records, access credentials or proposed cases are exported.
export function GET() {
  const sha256 = createHash("sha256")
    .update(JSON.stringify({ cases, documents, people, parties }))
    .digest("hex");
  return Response.json({
    editionEvidenceVersion: 1,
    slug: "casos-de-politica",
    editionDate: manifest.checkedAt,
    version: sha256,
    sha256,
    recordCount: cases.length,
    peopleCount: people.length,
    sourceReview: "not-certified-by-this-endpoint",
  });
}
