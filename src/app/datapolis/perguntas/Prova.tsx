import { num, showDate, type Cell, type Column } from "./modelo";
export function Quadro({
  columns,
  rows,
}: {
  columns: Column[];
  rows: Cell[][];
}) {
  return (
    <div
      className="max-w-full overflow-x-auto"
      tabIndex={0}
      role="region"
      aria-label="Tabela de suporte"
    >
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-y border-stone-300 bg-stone-100">
            {columns.map(([label, , unit], i) => (
              <th
                key={i}
                scope="col"
                className="px-3 py-2 align-bottom font-semibold"
              >
                {label}
                {unit && (
                  <span className="ml-1 font-normal text-stone-600">
                    ({unit})
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr className="border-b border-stone-200 align-top" key={i}>
              {columns.map(([, kind], j) => {
                const v = row[j];
                const content =
                  v == null || v === ""
                    ? "—"
                    : kind === "number" && typeof v === "number"
                      ? new Intl.NumberFormat("pt-PT", {
                          maximumFractionDigits: columns[j][2] === "€" ? 2 : 6,
                        }).format(v)
                      : kind === "date"
                        ? showDate(String(v))
                        : String(v);
                return (
                  <td
                    key={j}
                    className={
                      "px-3 py-2 " +
                      (kind === "number"
                        ? "whitespace-nowrap tabular-nums"
                        : "min-w-[7rem]")
                    }
                  >
                    {kind === "link" &&
                    typeof v === "string" &&
                    /^https:\/\//.test(v) ? (
                      <a
                        href={v}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#9d0010] underline"
                      >
                        Abrir fonte
                      </a>
                    ) : (
                      content
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function epoch(t: string) {
  const q = t.match(/^(\d{4})-Q([1-4])$/);
  if (q) return Date.UTC(Number(q[1]), 3 * (Number(q[2]) - 1), 1);
  return Date.parse(
    t.length === 4 ? t + "-01-01" : t.length === 7 ? t + "-01" : t
  );
}
function follows(a: string, b: string) {
  const distance = epoch(b) - epoch(a);
  const limit =
    a.length === 4 ? 370 : a.includes("Q") ? 100 : a.length === 7 ? 32 : 2;
  return distance <= limit * 86400000;
}
export function Grafico({
  points,
  unit = "",
  highlight = [],
  title,
}: {
  points: [string, number][];
  unit?: string;
  highlight?: string[];
  title: string;
}) {
  if (points.length < 2) return null;
  const w = 680,
    h = 156,
    left = 64,
    right = 16,
    top = 15,
    bottom = 28;
  const min = Math.min(...points.map((p) => p[1])),
    max = Math.max(...points.map((p) => p[1]));
  const first = epoch(points[0][0]),
    last = epoch(points[points.length - 1][0]);
  const x = (t: string) =>
    left + ((w - left - right) * (epoch(t) - first)) / (last - first || 1);
  const y = (n: number) =>
    max === min
      ? (top + h - bottom) / 2
      : top + ((h - top - bottom) * (max - n)) / (max - min);
  const path = points
    .map(
      ([t, v], i) =>
        (i > 0 && follows(points[i - 1][0], t) ? "L" : "M") +
        x(t).toFixed(1) +
        " " +
        y(v).toFixed(1)
    )
    .join(" ");
  return (
    <figure className="mt-4">
      <figcaption className="mb-1 text-sm font-medium text-stone-700">
        {title}
        {unit ? " · " + unit : ""}
      </figcaption>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="block h-auto w-full max-w-3xl"
        role="img"
        aria-label={
          title + " · " + points[0][0] + " a " + points[points.length - 1][0]
        }
      >
        <title>{title}</title>
        {Array.from(new Set([min, max])).map((v) => (
          <g key={v}>
            <line
              x1={left}
              x2={w - right}
              y1={y(v)}
              y2={y(v)}
              stroke="#d6d3d1"
            />
            <text
              x={left - 6}
              y={y(v) + 4}
              textAnchor="end"
              fill="#57534e"
              fontSize="12"
            >
              {new Intl.NumberFormat("pt-PT", {
                notation: "compact",
                maximumFractionDigits: 1,
              }).format(v)}
            </text>
          </g>
        ))}
        {min < 0 && max > 0 && (
          <line
            x1={left}
            x2={w - right}
            y1={y(0)}
            y2={y(0)}
            stroke="#888"
            strokeDasharray="3 4"
          />
        )}
        <path
          d={path}
          fill="none"
          stroke="#313d49"
          strokeWidth="2.2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {points
          .filter(
            (p, i) =>
              highlight.includes(p[0]) || i === 0 || i === points.length - 1
          )
          .map(([t, v]) => (
            <circle key={t} cx={x(t)} cy={y(v)} r="3.6" fill="#b70013">
              <title>
                {showDate(t)} · {num(v)} {unit}
              </title>
            </circle>
          ))}
        <text x={left} y={h - 5} fill="#57534e" fontSize="12">
          {showDate(points[0][0])}
        </text>
        <text
          x={w - right}
          y={h - 5}
          textAnchor="end"
          fill="#57534e"
          fontSize="12"
        >
          {showDate(points[points.length - 1][0])}
        </text>
      </svg>
    </figure>
  );
}
