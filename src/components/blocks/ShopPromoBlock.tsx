import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { SHOP_BOOKS, SHOP_PROMOS, SHOP_URL, type ShopPromoType } from "@/config/shopPromos";

const palettes = {
  sepia: {
    frame: "bg-[#faf6ee] border-[#d8c8af] border-t-[#93683c]",
    ink: "text-[#54391f]",
    action: "bg-[#76502e] text-white",
  },
  blue: {
    frame: "bg-[#f2f6f8] border-[#d4e0e6] border-t-[#355d77]",
    ink: "text-[#23475f]",
    action: "bg-[#315a74] text-white",
  },
  red: {
    frame: "bg-[#fff5f4] border-[#e7d0cf] border-t-primary",
    ink: "text-primary-dark",
    action: "bg-primary-dark text-white",
  },
  store: {
    frame: "bg-white border-stone-200 border-t-primary",
    ink: "text-stone-900",
    action: "bg-primary-dark text-white",
  },
};

export function ShopPromoBlock({ type, isAdmin }: { type: ShopPromoType; isAdmin: boolean }) {
  const { product, orientation } = SHOP_PROMOS[type];
  const vertical = orientation === "vertical";
  const book = product === "store" ? null : SHOP_BOOKS[product];
  const palette = palettes[book?.palette ?? "store"];
  const title = book?.title ?? "Loja PÁGINA UM";
  const href = book?.href ?? SHOP_URL;
  const action = book ? "Comprar livro" : "Visitar a loja";
  const covers = book ? [book] : Object.values(SHOP_BOOKS);
  const frame = `relative flex w-full flex-col overflow-hidden rounded-md border border-t-4 shadow-sm ${palette.frame} ${isAdmin
    ? "h-full min-h-0 pointer-events-none select-none"
    : vertical ? "h-[340px] min-h-[240px] lg:h-full" : "h-[172px] min-h-[128px] lg:h-full"}`;
  const content = (
    <div className={`flex h-full min-h-0 w-full min-w-0 items-center justify-center gap-[clamp(5px,2.5cqw,17px)] p-[clamp(7px,2.8cqw,16px)] ${vertical ? "flex-col" : "flex-row"}`}>
      <div className={`flex min-h-0 min-w-0 items-center justify-center gap-[clamp(2px,1.1cqw,8px)] ${vertical
        ? "w-full flex-1"
        : book ? "h-full w-[34%] shrink-0" : "h-full w-[47%] shrink-0"}`}>
        {covers.map(cover => (
          <span key={cover.cover} className="relative block h-full min-h-0 min-w-0 flex-1">
            <Image
              src={cover.cover}
              alt={`Capa de ${cover.title}`}
              fill
              sizes={vertical ? "180px" : "150px"}
              draggable={false}
              className="pointer-events-none object-contain drop-shadow-sm"
            />
          </span>
        ))}
      </div>
      <div className={`flex min-w-0 flex-col justify-center gap-[clamp(3px,1.5cqw,8px)] ${vertical ? "w-full shrink-0 items-center text-center" : "flex-1 items-start text-left"}`}>
        <p className={`font-serif font-bold leading-[1.12] break-words ${palette.ink} ${vertical
          ? "text-[clamp(15px,7cqw,26px)]"
          : "text-[clamp(13px,4.5cqw,26px)]"}`}>
          {title}
        </p>
        <p className={`leading-tight text-stone-700 ${vertical ? "text-[clamp(10px,4.6cqw,15px)]" : "text-[clamp(10px,2.7cqw,15px)]"}`}>
          {book?.author ?? "Livros e edições"}
        </p>
        <span className={`inline-flex max-w-full items-center justify-center gap-1 rounded px-2 py-1 font-semibold leading-tight ${palette.action} ${vertical ? "text-[clamp(10px,4.5cqw,14px)]" : "text-[clamp(10px,2.6cqw,14px)]"}`}>
          {action} <ArrowUpRight aria-hidden="true" className="h-3 w-3 shrink-0" />
        </span>
      </div>
    </div>
  );

  if (isAdmin) return <div className={frame} style={{ containerType: "size" }}>{content}</div>;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${title} — ${action} (abre numa nova janela)`}
      className={`${frame} transition-shadow hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`}
      style={{ containerType: "size" }}
    >
      {content}
    </a>
  );
}
