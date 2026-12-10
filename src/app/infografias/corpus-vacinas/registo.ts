import type { Infografia } from "@/infografias/registry";
import catalogue from "./data/catalogo.json";

/** Named views of one explorable dataset, each deep link also works in a WordPress block. */
export const vaccinationViews: Record<string, Infografia> = Object.fromEntries(
  catalogue.map((entry) => [
    "corpus-vacinas/" + entry.slug,
    {
      title: entry.title,
      load: async () => {
        const { forDisease } = await import("./_components/Infografia");
        return { default: forDisease(entry) };
      },
    },
  ])
);
