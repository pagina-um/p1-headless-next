import Link from "next/link";

export function CulturaSupplement({
  isAdmin,
  compact,
}: {
  isAdmin: boolean;
  compact: boolean;
}) {
  const frame =
    "@container flex w-full flex-col items-center justify-center overflow-hidden rounded-md border border-[#d7c299] bg-gradient-to-br from-[#faf4e9] via-[#f5ecd9] to-[#ecdfc3] text-stone-950 shadow-sm";
  const size = isAdmin ? "h-full" : "h-28 lg:h-full";
  const wordmark = (
    <>
      <span
        className={`flex items-center justify-center gap-[3cqw] font-sans font-semibold uppercase leading-none text-[#785326] before:h-px before:w-[12cqw] before:bg-[#bc9a65] after:h-px after:w-[12cqw] after:bg-[#bc9a65] ${compact ? "text-[clamp(7px,3cqw,9px)] tracking-[0.18em]" : "text-[clamp(7px,3.3cqw,12px)] tracking-[0.27em]"}`}
      >
        Suplemento
      </span>
      <span
        className={`font-instrument italic tracking-tight leading-none ${compact ? "text-[min(18cqw,31px)]" : "mt-1 text-[min(19cqw,64px)]"}`}
      >
        Cultura
      </span>
    </>
  );
  if (isAdmin)
    return (
      <div className={`${frame} ${size} pointer-events-none select-none`}>
        {wordmark}
      </div>
    );
  return (
    <Link
      href="/cultura"
      prefetch={false}
      aria-label="Suplemento Cultura"
      className={`${frame} ${size} transition-colors hover:border-amber-800 hover:text-[#72430e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-900`}
    >
      {wordmark}
    </Link>
  );
}
