import { editionResponse } from "../../../admin/datapolis/edicao-servida";
import { createHash } from "node:crypto";
import { cases, documents, manifest, parties, people } from "../_lib/data";

export const dynamic = "force-dynamic";

// This is evidence of the served edition, not proof of today's source review.
// No private records, access credentials or proposed cases are exported.
function makeBody() {
  const sha256 = createHash("sha256")
    .update(JSON.stringify({ cases, documents, people, parties }))
    .digest("hex");
  return JSON.stringify({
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

const body = makeBody();
export function GET(request: Request) {
  return editionResponse("casos-de-politica", body, request);
}
