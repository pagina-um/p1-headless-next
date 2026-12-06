import { notFound, redirect } from "next/navigation";
import { getProjecto } from "@/projectos/registry";

export default function ObservatorioDasUrgencias() {
  const { href } = getProjecto("observatorio-das-urgencias");
  if (!href) notFound();
  redirect(href);
}
