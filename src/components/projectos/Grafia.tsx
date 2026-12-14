"use client";
import { useEffect } from "react";
import { observe } from "@/projectos/ortografia/screen";

// Mount once per DATAPOLIS layout, including for client-side navigation.
export function Grafia() {
  useEffect(() => observe(document), []);
  return null;
}
