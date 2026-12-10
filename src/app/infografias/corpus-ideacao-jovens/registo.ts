import type { Infografia } from "@/infografias/registry";
import catalogue from "./data/catalogo.json";

export const youthViews: Record<string, Infografia> = Object.fromEntries(
  catalogue.map((view) => [
    "corpus-ideacao-jovens/" + view.slug,
    {
      title: view.title,
      load: async () => {
        const { forView } = await import("./_components/Infografia");
        return { default: forView(view) };
      },
    },
  ])
);
