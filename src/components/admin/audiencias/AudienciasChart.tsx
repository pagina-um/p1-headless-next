"use client";

import { useEffect, useId, useRef, useState } from "react";
import type {
  AudienciasGranularity,
  AudienciasSeriesPoint,
} from "@/types/audiencias";
import { formatDate, LISBON_TIMEZONE, numberFormat } from "./helpers";

interface ChartProps {
  points: AudienciasSeriesPoint[];
  granularity: AudienciasGranularity;
}

function pointLabel(date: string, granularity: AudienciasGranularity): string {
  if (granularity === "day") return formatDate(date);
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "shortOffset",
  }).format(new Date(date));
}

function tickLabel(date: string, granularity: AudienciasGranularity): string {
  if (granularity === "day") return formatDate(date);
  return new Intl.DateTimeFormat("pt-PT", {
    timeZone: LISBON_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function AudienciasChart({ points, granularity }: ChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);
  const [selected, setSelected] = useState<number | null>(null);
  const gradientId = `audience-area-${useId().replace(/:/g, "")}`;
  const height = 250;
  const left = width < 450 ? 42 : 54;
  const right = 18;
  const top = 22;
  const bottom = 38;
  const graphWidth = width - left - right;
  const graphHeight = height - top - bottom;
  const maxValue = Math.max(1, ...points.map((point) => point.pageviews));
  const magnitude = 10 ** Math.floor(Math.log10(maxValue));
  const maximum = Math.ceil(maxValue / magnitude) * magnitude;
  const x = (index: number) =>
    left +
    (points.length <= 1
      ? graphWidth / 2
      : (index / (points.length - 1)) * graphWidth);
  const y = (value: number) => top + graphHeight * (1 - value / maximum);
  const line = points
    .map(
      (point, index) =>
        `${index === 0 ? "M" : "L"} ${x(index)} ${y(point.pageviews)}`
    )
    .join(" ");
  const area = points.length
    ? `${line} L ${x(points.length - 1)} ${y(0)} L ${x(0)} ${y(0)} Z`
    : "";
  const tickCount = width < 500 ? 3 : 6;
  const indices = Array.from(
    new Set(
      Array.from({ length: Math.min(tickCount, points.length) }, (_, index) =>
        Math.round(
          (index * (points.length - 1)) /
            Math.max(1, Math.min(tickCount, points.length) - 1)
        )
      )
    )
  );
  const selectedPoint = selected !== null ? points[selected] : undefined;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width;
      if (nextWidth) setWidth(Math.max(240, Math.floor(nextWidth)));
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => setSelected(null), [points]);

  return (
    <figure className="min-w-0">
      <div
        ref={containerRef}
        className="min-w-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-stone-700 focus-visible:ring-offset-2"
        role="group"
        tabIndex={points.length ? 0 : -1}
        aria-label="Gráfico de visualizações. Usa as setas esquerda e direita para consultar os valores."
        onKeyDown={(event) => {
          if (
            !points.length ||
            !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
          )
            return;
          event.preventDefault();
          setSelected((value) => {
            if (event.key === "Home") return 0;
            if (event.key === "End") return points.length - 1;
            return Math.max(
              0,
              Math.min(
                points.length - 1,
                (value ?? 0) + (event.key === "ArrowLeft" ? -1 : 1)
              )
            );
          });
        }}
      >
        {points.length ? (
          <svg
            width="100%"
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`Visualizações por ${granularity === "day" ? "dia" : "hora"}, de ${pointLabel(points[0].date, granularity)} a ${pointLabel(points[points.length - 1].date, granularity)}.`}
            className="block touch-pan-y"
            onPointerMove={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              const position =
                ((event.clientX - rect.left) * width) / rect.width;
              setSelected(
                Math.max(
                  0,
                  Math.min(
                    points.length - 1,
                    Math.round(
                      ((position - left) / graphWidth) * (points.length - 1)
                    )
                  )
                )
              );
            }}
            onPointerLeave={() => setSelected(null)}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#cf2e2e" stopOpacity="0.13" />
                <stop offset="100%" stopColor="#cf2e2e" stopOpacity="0.01" />
              </linearGradient>
            </defs>
            {Array.from(
              new Set([
                0,
                Math.round(maximum / 3),
                Math.round((maximum * 2) / 3),
                maximum,
              ])
            ).map((value) => (
              <g key={value}>
                <line
                  x1={left}
                  x2={width - right}
                  y1={y(value)}
                  y2={y(value)}
                  stroke="#e7e5e4"
                  strokeDasharray={value === 0 ? undefined : "3 5"}
                />
                <text
                  x={left - 10}
                  y={y(value) + 4}
                  textAnchor="end"
                  fontSize="11"
                  fill="#78716c"
                >
                  {new Intl.NumberFormat("pt-PT", {
                    notation: "compact",
                    maximumFractionDigits: 1,
                  }).format(value)}
                </text>
              </g>
            ))}
            <path d={area} fill={`url(#${gradientId})`} />
            <path
              d={line}
              fill="none"
              stroke="#cf2e2e"
              strokeWidth="2.5"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {points.length === 1 && (
              <circle
                cx={x(0)}
                cy={y(points[0].pageviews)}
                r="4"
                fill="#cf2e2e"
              />
            )}
            {indices.map((index) => (
              <text
                key={index}
                x={x(index)}
                y={height - 12}
                textAnchor={
                  indices.length === 1
                    ? "middle"
                    : index === 0
                      ? "start"
                      : index === points.length - 1
                        ? "end"
                        : "middle"
                }
                fontSize="11"
                fill="#78716c"
              >
                {tickLabel(points[index].date, granularity)}
              </text>
            ))}
            {selectedPoint && selected !== null && (
              <g>
                <line
                  x1={x(selected)}
                  x2={x(selected)}
                  y1={top}
                  y2={y(0)}
                  stroke="#a8a29e"
                  strokeDasharray="3 4"
                />
                <circle
                  cx={x(selected)}
                  cy={y(selectedPoint.pageviews)}
                  r="5"
                  fill="#cf2e2e"
                  stroke="white"
                  strokeWidth="2"
                />
              </g>
            )}
          </svg>
        ) : (
          <div className="flex h-[250px] items-center justify-center text-sm text-stone-500">
            Sem série temporal disponível para este período.
          </div>
        )}
      </div>
      <figcaption className="flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-gray-100 pt-3 text-xs text-stone-500">
        <span className="inline-flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-primary" />
          Visualizações medidas · Hora de Lisboa
        </span>
        <span aria-live="polite" className="text-stone-700">
          {selectedPoint
            ? `${pointLabel(selectedPoint.date, granularity)}: ${numberFormat.format(selectedPoint.pageviews)}`
            : "Passa sobre o gráfico ou usa as setas."}
        </span>
      </figcaption>
    </figure>
  );
}
