import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const cookieName = "datapolis_ensaio_perguntas";
const inviteHash = Buffer.from(
  "7a66173bbc8c325e9df57d928901b9013e77f618f98fb6e7e4c21f90d4b09819",
  "hex"
);
export function validInvite(token: string) {
  return (
    process.env.VERCEL_ENV !== "production" &&
    token.length === 43 &&
    timingSafeEqual(createHash("sha256").update(token).digest(), inviteHash)
  );
}
export async function allowed() {
  if (process.env.VERCEL_ENV === "production") return false;
  return validInvite((await cookies()).get(cookieName)?.value ?? "");
}
