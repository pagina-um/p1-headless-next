import { PROJECTOS, projectoHref, type Projecto } from "@/projectos/registry";

const STORAGE_KEY = "p1:datapolis:banner:v1";
let memory = "";
let storageUnavailable = false;

// Persist only catalogue slugs, never visited URLs or a reader identifier.
// Drawing from what's left also handles added, renamed and retired projects.
export function drawProject(
  history: string,
  pathname: string,
  current?: string
) {
  const seen = new Set(history.split(",").filter(Boolean));
  const eligible = PROJECTOS.filter((p) => projectoHref(p) !== pathname);
  let choices = eligible.filter((p) => !seen.has(p.slug));
  if (!choices.length) {
    const last = history.split(",").pop();
    seen.clear();
    choices = eligible.filter((p) => p.slug !== last);
    if (!choices.length) choices = eligible;
  }
  // Another tab may have advanced the cycle since this page was opened.
  if (current && choices.some((p) => p.slug === current)) {
    const others = choices.filter((p) => p.slug !== current);
    if (others.length) choices = others;
    else if (eligible.length > 1) {
      seen.clear();
      choices = eligible.filter((p) => p.slug !== current);
    }
  }
  const project: Projecto | undefined =
    choices[Math.floor(Math.random() * choices.length)];
  if (project) seen.add(project.slug);
  return { project, history: Array.from(seen).join(",") };
}

export function nextProject(pathname: string, current?: string) {
  let history = memory;
  try {
    if (!storageUnavailable)
      history = window.localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    storageUnavailable = true;
  }
  const result = drawProject(history, pathname, current);
  memory = result.history;
  try {
    if (!storageUnavailable) window.localStorage.setItem(STORAGE_KEY, memory);
  } catch {
    storageUnavailable = true;
  }
  return result.project;
}
