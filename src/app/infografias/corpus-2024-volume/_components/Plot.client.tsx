"use client";
import {
  useState,
  useRef,
  useEffect,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { ageLabel, format, sequence, type Count } from "./Controls";

export interface Series {
  label: string;
  color: string;
  dash?: string;
}
type Dot = { age: number; values: Count[] };
interface Props {
  rows: Dot[];
  series: Series[];
  age: number;
  select: (age: number) => void;
  title: string;
  kind?: "line" | "bars" | "stack";
}
export default function Plot({
  rows,
  series,
  age,
  select,
  title,
  kind = "line",
}: Props) {
  const [tooltip, setTooltip] = useState<{ x: number; y: number } | null>(null);
  const [width, setWidth] = useState(640);
  const canvas = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const actual = Math.round(entries[0].contentRect.width);
      if (actual > 0) setWidth(Math.max(200, actual));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const height = kind === "bars" ? 170 : 232;
  const left = width < 420 ? 40 : 52,
    right = width - 14,
    top = 14,
    bottom = height - 38;
  const lo = rows[0].age,
    hi = rows[rows.length - 1].age;
  const maximum = Math.max(
    1,
    ...rows.flatMap((r) => r.values.map((n) => n ?? 0))
  );
  const step =
    kind === "stack"
      ? 25
      : ([
          1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000,
          25000,
        ].find((n) => n >= maximum / 4) ?? 50000);
  const cap = kind === "stack" ? 100 : Math.ceil(maximum / step) * step;
  const x = (a: number) =>
    kind === "bars"
      ? left + ((a - lo + 0.5) * (right - left)) / rows.length
      : left + ((a - lo) * (right - left)) / Math.max(1, hi - lo);
  const y = (v: number) => bottom - (v * (bottom - top)) / cap;
  const tickStep =
    [1, 2, 5, 10, 20, 25, 50].find(
      (n) => n >= (hi - lo) / (width < 420 ? 4 : 7)
    ) ?? 100;
  const ticks = [
    lo,
    ...sequence(lo + 1, hi - 1).filter(
      (a) =>
        a % tickStep === 0 &&
        a - lo >= tickStep * 0.65 &&
        hi - a >= tickStep * 0.65
    ),
    hi,
  ];
  const selected = rows[age - lo];
  function pointer(e: PointerEvent<SVGSVGElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) * width) / rect.width;
    const a =
      kind === "bars"
        ? lo + Math.floor(((px - left) * rows.length) / (right - left))
        : lo + Math.round(((px - left) * (hi - lo)) / (right - left));
    select(Math.min(hi, Math.max(lo, a)));
    setTooltip({
      x: Math.max(4, Math.min(rect.width - 184, e.clientX - rect.left + 10)),
      y: Math.min(rect.height - 28, Math.max(0, e.clientY - rect.top - 32)),
    });
  }
  function keyboard(e: KeyboardEvent<SVGSVGElement>) {
    const next: Record<string, number> = {
      ArrowLeft: age - 1,
      ArrowRight: age + 1,
      Home: lo,
      End: hi,
    };
    if (e.key in next) {
      e.preventDefault();
      select(Math.min(hi, Math.max(lo, next[e.key])));
    }
  }
  const unit = (v: number) =>
    kind === "stack"
      ? Math.round(v * 10) / 10 + "%"
      : v >= 1000
        ? v / 1000 + " mil"
        : String(v);
  return (
    <div className="relative my-3 min-w-0">
      <svg
        ref={canvas}
        role="img"
        aria-label={title}
        tabIndex={0}
        className="block h-auto w-full touch-pan-y overflow-visible text-[11px] text-stone-600"
        viewBox={`0 0 ${width} ${height}`}
        onKeyDown={keyboard}
        onPointerDown={pointer}
        onPointerMove={(e) => {
          if (e.pointerType === "mouse") pointer(e);
        }}
        onPointerLeave={() => setTooltip(null)}
        onBlur={() => setTooltip(null)}
      >
        <title>{title}</title>
        <desc>Escolha uma idade com as setas, o rato ou o selector.</desc>
        {kind === "stack" &&
          series.map((s, i) => {
            const points = (row: Dot, end: number) =>
              x(row.age) +
              "," +
              y(
                row.values
                  .slice(0, end)
                  .reduce<number>((sum, n) => sum + (n ?? 0), 0)
              );
            return (
              <polygon
                key={s.label}
                fill={s.color}
                points={[
                  ...rows.map((r) => points(r, i + 1)),
                  ...rows
                    .slice()
                    .reverse()
                    .map((r) => points(r, i)),
                ].join(" ")}
              />
            );
          })}
        {sequence(0, cap / step).map((i) => (
          <g key={i}>
            <line
              x1={left}
              x2={right}
              y1={y(i * step)}
              y2={y(i * step)}
              stroke="#d6dee6"
            />
            <text
              x={left - 5}
              y={y(i * step) + 4}
              textAnchor="end"
              fill="currentColor"
            >
              {unit(i * step)}
            </text>
          </g>
        ))}
        {ticks.map((a) => (
          <text
            key={a}
            x={x(a)}
            y={bottom + 17}
            textAnchor={a === lo ? "start" : a === hi ? "end" : "middle"}
            fill="currentColor"
          >
            {a}
          </text>
        ))}
        <text x={right} y={height - 1} textAnchor="end" fill="currentColor">
          Idade à entrada (anos)
        </text>
        {kind === "line" &&
          series.map((s, i) => {
            let connected = false;
            const path = rows
              .map((row) => {
                const v = row.values[i];
                if (v == null) {
                  connected = false;
                  return "";
                }
                const point =
                  (connected ? "L" : "M") +
                  x(row.age).toFixed(2) +
                  " " +
                  y(v).toFixed(2);
                connected = true;
                return point;
              })
              .join(" ");
            return (
              <path
                key={s.label}
                d={path}
                fill="none"
                stroke={s.color}
                strokeWidth={2.6}
                strokeDasharray={s.dash}
                strokeLinejoin="round"
              />
            );
          })}
        {kind === "bars" &&
          rows.map((r) => {
            const val = r.values[0];
            const w = (0.74 * (right - left)) / rows.length;
            return val == null ? null : (
              <rect
                key={r.age}
                x={x(r.age) - w / 2}
                y={y(val)}
                width={w}
                height={bottom - y(val)}
                fill={r.age === age ? "#173c75" : series[0].color}
              />
            );
          })}
        {kind !== "bars" && (
          <line
            x1={x(age)}
            x2={x(age)}
            y1={top}
            y2={bottom}
            stroke="#273c53"
            strokeDasharray="3 4"
          />
        )}
        {kind === "line" &&
          selected?.values.map((n, i) =>
            n == null ? null : (
              <circle
                key={i}
                cx={x(age)}
                cy={y(n)}
                r={4.5}
                stroke="white"
                strokeWidth={1.5}
                fill={series[i].color}
              />
            )
          )}
      </svg>
      {tooltip && selected && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute z-10 w-44 rounded border border-gray-300 bg-white p-2 text-xs leading-snug text-stone-900 shadow-md"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <b className="text-primary-dark">{ageLabel(age)}</b>
          {series.map((s, i) => (
            <div key={s.label}>
              {s.label} ·{" "}
              <strong>
                {kind === "stack"
                  ? unit(selected.values[i] ?? 0).replace(".", ",")
                  : format(selected.values[i])}
              </strong>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
