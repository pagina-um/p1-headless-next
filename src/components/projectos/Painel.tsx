"use client";

import { useId, useRef } from "react";

export function Painel({
  label,
  title,
  children,
}: {
  label?: string;
  title: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        className="min-h-8 whitespace-nowrap font-medium underline decoration-current underline-offset-4 hover:text-black"
        onClick={() => ref.current?.showModal()}
      >
        {label ?? title}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={id}
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.close();
        }}
        className="m-auto w-[92vw] max-w-xl rounded-lg bg-white p-0 text-left shadow-xl backdrop:bg-black/50"
      >
        <div className="flex max-h-[85dvh] flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-2">
            <h2 id={id} className="!m-0 !text-xl !leading-tight">
              {title}
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="min-h-11 shrink-0 px-1 text-sm font-semibold underline underline-offset-4"
            >
              Fechar
            </button>
          </div>
          <div className="grid gap-3 overflow-y-auto overscroll-contain p-4 text-[15px] leading-relaxed text-stone-700 [&_a]:!underline [&_a]:underline-offset-4 [&_.dp-p1_svg]:!w-32 [&_.dp-cp_span]:!w-20">
            {children}
          </div>
        </div>
      </dialog>
    </>
  );
}
