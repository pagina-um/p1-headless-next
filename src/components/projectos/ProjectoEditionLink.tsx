"use client";

import type { ReactNode, SyntheticEvent } from "react";

export function ProjectoEditionLink({
  href,
  newWindow = true,
  children = "Abrir à parte",
}: {
  href?: string;
  newWindow?: boolean;
  children?: ReactNode;
}) {
  // An empty relative URL opens the current native page, including its query.
  // Resolve it again on activation to include client-side filters and fragments.
  function resolveCurrentPage(event: SyntheticEvent<HTMLAnchorElement>) {
    event.currentTarget.href = window.location.href;
  }
  const resolveHref = href === undefined ? resolveCurrentPage : undefined;

  return (
    <a
      href={href ?? ""}
      onFocus={resolveHref}
      onClick={resolveHref}
      onAuxClick={resolveHref}
      onContextMenu={resolveHref}
      target={newWindow ? "_blank" : undefined}
      rel={newWindow ? "noopener noreferrer" : undefined}
      className="inline-flex min-h-8 items-center rounded border border-stone-300 bg-white px-2 text-sm font-medium text-stone-700 visited:text-stone-700 hover:border-stone-400 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
    >
      {children}
      {newWindow && <span className="sr-only"> (nova janela)</span>}
    </a>
  );
}
