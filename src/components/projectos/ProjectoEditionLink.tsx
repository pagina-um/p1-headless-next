import type { ReactNode } from "react";

export function ProjectoEditionLink({
  href,
  newWindow = false,
  children = "Abrir à parte",
}: {
  href: string;
  newWindow?: boolean;
  children?: ReactNode;
}) {
  return (
    <a
      href={href}
      target={newWindow ? "_blank" : undefined}
      rel={newWindow ? "noopener noreferrer" : undefined}
      className="inline-flex min-h-8 items-center rounded border border-stone-300 bg-white px-2 text-sm font-medium text-stone-700 visited:text-stone-700 hover:border-stone-400 hover:bg-stone-100 hover:text-stone-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-700"
    >
      {children}
      {newWindow && <span className="sr-only"> (nova janela)</span>}
    </a>
  );
}
