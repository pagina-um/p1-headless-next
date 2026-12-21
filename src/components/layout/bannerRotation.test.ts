import { PROJECTOS, projectoHref } from "@/projectos/registry";
import { drawProject, nextProject } from "./bannerRotation";

it("shows the entire catalogue in each cycle without repeating at the boundary", () => {
  let history = "";
  let previous: string | undefined;
  const catalogue = new Set(PROJECTOS.map((p) => projectoHref(p)));
  expect(catalogue.size).toBe(PROJECTOS.length);
  for (let cycle = 0; cycle < 5; cycle++) {
    const links = new Set<string>();
    for (let n = 0; n < PROJECTOS.length; n++) {
      const drawn = drawProject(history, "/");
      const project = drawn.project!;
      expect(project.slug).not.toBe(previous);
      links.add(projectoHref(project));
      previous = project.slug;
      history = drawn.history;
    }
    expect(links).toEqual(catalogue);
  }
});

it("respects the current project page and recognises new catalogue entries", () => {
  const [first, second, ...rest] = PROJECTOS;
  const history = ["retired", ...rest.map((p) => p.slug)].join(",");
  expect(drawProject(history, projectoHref(first)).project).toEqual(second);
  expect(drawProject(history, "/", second.slug).project).toEqual(first);
});

it("keeps rotating when the browser blocks storage", () => {
  // The node environment has no window.
  const cycle = PROJECTOS.map(() => nextProject("/")?.slug);
  expect(new Set(cycle).size).toBe(PROJECTOS.length);
});
