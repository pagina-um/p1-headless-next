import { Logo } from "@/components/ui/Logo";

const reds = [
  [1, 0.96, 0.88, 0.62],
  [1, 0.90, 0.68, 0.48],
  [0.98, 0.74, 0.54, 0.34],
  [0.90, 0.60, 0.38, 0.22],
];

/** Responsive vector adaptation of the approved DATAPOLIS identity. */
export function DatapolisBrand() {
  return (
    <div className="max-w-3xl bg-white px-4 py-6 sm:px-8 sm:py-9">
      <h1 className="sr-only">DATAPOLIS — Jornalismo de Dados</h1>
      <div aria-hidden="true" className="flex items-start gap-[3%]">
        <svg viewBox="0 0 76 76" className="mt-1 h-auto w-[14%] shrink-0" fill="#e10012">
          {reds.map((row, y) => row.map((opacity, x) => (
            <rect key={`${x}-${y}`} x={x * 20} y={y * 20} width="16" height="16" rx="2.5" opacity={opacity} />
          )))}
        </svg>
        <div className="min-w-0 flex-1">
          <div className="whitespace-nowrap text-[clamp(1.65rem,6.6vw,4.35rem)] font-black leading-none tracking-[-0.055em] text-black">
            DATA<span className="text-[#e10012]">POLIS</span>
          </div>
          <div className="mt-2 text-[clamp(0.56rem,1.8vw,0.95rem)] font-medium uppercase tracking-[0.23em] text-black">
            Jornalismo de Dados
          </div>
        </div>
      </div>
      <div className="mt-5 flex justify-end border-t-2 border-[#e10012] pt-2">
        <div className="w-[30%] max-w-40">
          <Logo />
        </div>
      </div>
      <p className="mt-5 text-center text-base italic text-stone-900 sm:text-xl">
        Conhecer a sociedade através dos dados.
      </p>
    </div>
  );
}
