import { permanentRedirect } from "next/navigation";

// The index has moved; the child project routes remain unchanged.
export default function LegacyProjectosIndex() {
  permanentRedirect("/datapolis");
}
