import { Facebook, ArrowUpRight } from "lucide-react";

const FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61595697381221";
const SUBSCRIPTION_LABEL = "Subscreva o Suplemento Cultura no Facebook";

export function CulturaFacebook({
  isAdmin,
  compact,
}: {
  isAdmin: boolean;
  compact: boolean;
}) {
  const frame =
    "flex w-full min-w-0 items-center justify-center gap-2 overflow-hidden rounded-md border border-[#d9d3cb] bg-[#fffcf6] px-2 text-stone-900 shadow-sm";
  const body = (
    <>
      <span className="flex shrink-0 items-center justify-center rounded-full bg-[#1877f2] p-1.5 text-white">
        <Facebook aria-hidden="true" className={compact ? "h-4 w-4" : "h-6 w-6"} />
      </span>
      <span className="min-w-0 font-serif font-bold leading-tight">
        <span className="block text-xs font-medium">Subscreva o</span>
        <span className={compact ? "block text-xs" : "block text-base"}>Suplemento Cultura</span>
        <span className="flex items-center gap-0.5 text-xs font-semibold text-[#145db1]">
          no Facebook <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0" />
        </span>
      </span>
    </>
  );

  if (isAdmin)
    return (
      <div className={`${frame} pointer-events-none h-full select-none`}>
        {body}
      </div>
    );

  return (
    <a
      href={FACEBOOK_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${SUBSCRIPTION_LABEL} (abre numa nova janela)`}
      className={`${frame} h-28 transition-colors hover:border-[#1877f2] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1877f2] lg:h-full`}
    >
      {body}
    </a>
  );
}
