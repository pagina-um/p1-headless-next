import type { Infografia } from "@/infografias/registry";
import { views } from "./modelo";
export const adolescentVaccineViews: Record<string, Infografia> =
  Object.fromEntries(
    views.map((view) => [
      "corpus-vacinas-adolescentes/" + view.slug,
      {
        title: view.title,
        load: async () => {
          const { forView } = await import("./_components/Infografia");
          return { default: forView(view) };
        },
      },
    ])
  );
