import { editionResponse } from "../../../admin/datapolis/edicao-servida";
import { createHash } from "node:crypto";
import { date, indexed, pending, records, seasonAmount, seasonEstimate, sum } from "../archive";

export const dynamic = "force-dynamic";

// Generated from exactly the records used by the public project.
// Monetary values are integer cents, not euros or rounded estimates.
function makeBody() {
  const sha256 = createHash("sha256")
    .update(JSON.stringify(records))
    .digest("hex");
  return JSON.stringify({
    editionEvidenceVersion: 1,
    slug: "natal-em-contas",
    editionDate: date,
    version: sha256,
    sha256,
    recordCount: indexed.length,
    pendingCount: pending.length,
    documentedCents: sum(indexed, seasonAmount),
    estimatedCents: sum(indexed, seasonEstimate),
    sourceReview: "not-certified-by-this-endpoint",
  });
}

const body = makeBody();
export function GET(request: Request) {
  return editionResponse("natal-em-contas", body, request);
}
