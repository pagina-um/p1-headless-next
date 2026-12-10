import { Fragment, useState } from "react";
import { number, type Panel } from "../modelo";

export function Plot({
  panel,
  year,
  onYear,
}: {
  panel: Panel;
  year: number;
  onYear: (year: number) => void;
}) {
  const [detail, setDetail] = useState<number | null>(null);
  const {
    heading,
    groups,
    series,
    tick,
    goal,
    mode,
    unit = "Episódios",
    format = number,
  } = panel;
  const left = 49,
    right = 466,
    top = 21,
    bottom = 210,
    slot = (right - left) / groups.length;
  const y = (n: number) => bottom - (n / goal) * (bottom - top);
  const ticks = Array.from({ length: Math.round(goal / tick) + 1 }, (_, i) =>
    Math.min(goal, i * tick)
  );
  return (
    <div
      className="min-w-0 rounded border border-stone-200 bg-white p-3"
      data-plot={heading}
    >
      <h4 className="m-0 font-serif text-lg font-bold leading-tight text-slate-900">
        {heading}
      </h4>
      <div className="mt-1 text-xs text-stone-600">{unit}</div>
      <div className="relative">
        <svg
          viewBox="0 0 475 252"
          role="group"
          aria-label={heading}
          className="block h-auto w-full overflow-visible"
        >
          {ticks.map((t) => (
            <g key={t} aria-hidden="true">
              <path
                d={`M${left},${y(t)}H${right}`}
                stroke="#d7dddf"
                strokeWidth="1"
              />
              <text
                x={left - 7}
                y={y(t) + 5}
                textAnchor="end"
                fill="#43505c"
                fontSize="13"
              >
                {format(t)}
              </text>
            </g>
          ))}
          {groups.map((g, i) => {
            const cx = left + (i + 0.5) * slot,
              selected = g.year === year,
              range = slot * (mode === "group" ? 0.77 : 0.68);
            const sw = mode === "group" ? range / g.values.length : range;
            const choose = () => {
              if (g.year !== undefined) onYear(g.year);
            };
            return (
              <g
                key={g.caption}
                role={g.year !== undefined ? "button" : "img"}
                tabIndex={0}
                aria-label={g.info}
                aria-pressed={g.year !== undefined ? selected : undefined}
                data-year={g.year}
                className={
                  g.year !== undefined ? "cursor-pointer" : "cursor-help"
                }
                onClick={choose}
                onKeyDown={(e) => {
                  if (
                    g.year !== undefined &&
                    (e.key === "Enter" || e.key === " ")
                  ) {
                    e.preventDefault();
                    choose();
                  }
                }}
                onPointerEnter={() => setDetail(i)}
                onPointerLeave={() => setDetail(null)}
                onFocus={() => setDetail(i)}
                onBlur={() => setDetail(null)}
              >
                <title>{g.info}</title>
                <rect
                  x={cx - slot / 2 + 1}
                  y={top - 11}
                  width={slot - 2}
                  height={bottom - top + 37}
                  rx={3}
                  fill={selected || detail === i ? "#f6e8eb" : "transparent"}
                />
                {g.values.map((v, j) => {
                  const from =
                    mode === "stack"
                      ? g.values.slice(0, j).reduce((sum, n) => sum + n, 0)
                      : 0;
                  const x =
                    mode === "group" ? cx - range / 2 + j * sw : cx - sw / 2;
                  return (
                    <Fragment key={j}>
                      <rect
                        x={x}
                        y={y(from + v)}
                        width={sw - (mode === "group" ? 2 : 0)}
                        height={Math.max(0, y(from) - y(from + v))}
                        rx={1}
                        fill={series[j].colour}
                      />
                      {!mode && (
                        <text
                          x={cx}
                          y={Math.max(13, y(v) - 6)}
                          textAnchor="middle"
                          fill="#273744"
                          fontSize="13"
                          fontWeight="600"
                        >
                          {format(v)}
                        </text>
                      )}
                    </Fragment>
                  );
                })}
                <text
                  x={cx}
                  y={bottom + 23}
                  textAnchor="middle"
                  fontSize="13"
                  fill="#33485a"
                >
                  {g.caption}
                </text>
              </g>
            );
          })}
        </svg>
        {detail !== null && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-7 left-2 right-2 rounded bg-slate-900 px-2 py-1 text-center text-xs leading-snug text-white"
          >
            {groups[detail]?.info}
          </div>
        )}
      </div>
      {series.length > 1 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-700">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1">
              <i
                aria-hidden="true"
                className="inline-block h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: s.colour }}
              />
              {s.name}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
