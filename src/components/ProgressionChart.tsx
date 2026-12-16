"use client";

import { TrendingUp } from "lucide-react";
import { useState } from "react";
import { formatWeight, kgToLb } from "@/lib/progression-engine";
import type { MetricType, ProgressionPoint, WeightUnit } from "@/lib/types";

interface ProgressionChartProps {
  title: string;
  points: ProgressionPoint[];
  metricType: MetricType;
  unit: WeightUnit;
}

type ChartSeriesMode = "top_load" | "e1rm" | "reps" | "hold";

export function ProgressionChart({
  title,
  points,
  metricType,
  unit,
}: ProgressionChartProps) {
  const defaultMode: ChartSeriesMode =
    metricType === "hold_seconds"
      ? "hold"
      : metricType === "weighted_reps"
        ? "top_load"
        : "reps";

  const [mode, setMode] = useState<ChartSeriesMode>(defaultMode);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  // Keep mode aligned if the user switches between a weighted tree and a static hold tree
  const effectiveMode: ChartSeriesMode =
    metricType === "hold_seconds"
      ? "hold"
      : metricType === "reps"
        ? "reps"
        : mode === "hold"
          ? "top_load"
          : mode;

  if (points.length === 0) {
    return (
      <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-6 text-center">
        <TrendingUp className="mx-auto mb-2 h-8 w-8 text-zinc-600" />
        <p className="text-sm font-semibold text-zinc-300">
          No logged sessions yet for {title}
        </p>
        <p className="mt-1 text-xs text-zinc-500">
          Log working sets to watch your weighted load, e1RM, or hold duration climb over
          time.
        </p>
      </div>
    );
  }

  const getRawValue = (p: ProgressionPoint): number => {
    if (effectiveMode === "hold") return p.bestHoldSeconds;
    if (effectiveMode === "reps") return p.bestReps;
    if (effectiveMode === "e1rm") {
      return unit === "lb" ? kgToLb(p.addedE1rmKg) : p.addedE1rmKg;
    }
    return unit === "lb" ? kgToLb(p.topAddedWeightKg) : p.topAddedWeightKg;
  };

  const formatMetricValue = (p: ProgressionPoint): string => {
    if (effectiveMode === "hold") return `${p.bestHoldSeconds}s hold`;
    if (effectiveMode === "reps") return `${p.bestReps} reps`;
    if (effectiveMode === "e1rm") {
      return `${formatWeight(p.addedE1rmKg, unit, { signed: true })} e1RM`;
    }
    return formatWeight(p.topAddedWeightKg, unit, { signed: true });
  };

  const values = points.map(getRawValue);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const padding = Math.max(2, (maxVal - minVal) * 0.25);
  const yMin = Math.floor(minVal - padding);
  const yMax = Math.ceil(maxVal + padding);
  const yRange = Math.max(1, yMax - yMin);

  const width = 560;
  const height = 210;
  const padLeft = 44;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 32;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = points.map((p, idx) => {
    const x =
      points.length === 1
        ? padLeft + plotW / 2
        : padLeft + (idx / (points.length - 1)) * plotW;
    const y = padTop + plotH - ((getRawValue(p) - yMin) / yRange) * plotH;
    return { x, y, point: p };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const latest = points[points.length - 1];
  const first = points[0];
  const delta = Math.round((getRawValue(latest) - getRawValue(first)) * 10) / 10;
  const hovered = activeIndex !== null ? coords[activeIndex] : coords[coords.length - 1];

  return (
    <div className="rounded-3xl border border-zinc-800/80 bg-zinc-900/40 p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Progression Trend · {title}
          </p>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="text-2xl font-extrabold text-white">
              {formatMetricValue(hovered.point)}
            </span>
            {points.length > 1 && (
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                  delta >= 0
                    ? "bg-emerald-400/15 text-emerald-300"
                    : "bg-rose-500/15 text-rose-300"
                }`}
              >
                {delta >= 0 ? "+" : ""}
                {delta}
                {effectiveMode === "hold"
                  ? "s"
                  : effectiveMode === "reps"
                    ? " reps"
                    : ` ${unit}`}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            {hovered.point.label} · BW {formatWeight(hovered.point.bodyweightKg, unit)}
            {hovered.point.avgRpe ? ` · Avg RPE ${hovered.point.avgRpe}` : ""}
          </p>
        </div>

        {metricType === "weighted_reps" && (
          <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            <button
              type="button"
              onClick={() => setMode("top_load")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                effectiveMode === "top_load"
                  ? "bg-emerald-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Top Added
            </button>
            <button
              type="button"
              onClick={() => setMode("e1rm")}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                effectiveMode === "e1rm"
                  ? "bg-emerald-400 text-zinc-950"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              Est. 1RM
            </button>
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-52 w-full min-w-[320px]"
          role="img"
          aria-label={`Progression chart for ${title}`}
        >
          <defs>
            <linearGradient id="ccAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Horizontal grid lines */}
          {[0, 0.5, 1].map((t) => {
            const y = padTop + plotH - t * plotH;
            const labelVal = Math.round((yMin + t * yRange) * 10) / 10;
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#27272a"
                  strokeDasharray="4 4"
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-zinc-500 text-[10px]"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#ccAreaGrad)" />}
          {coords.length > 1 && (
            <path
              d={linePath}
              fill="none"
              stroke="#34d399"
              strokeWidth="2.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map((c, idx) => {
            const isSelected =
              activeIndex === idx || (activeIndex === null && idx === coords.length - 1);
            return (
              <g
                key={c.point.workoutId}
                className="cursor-pointer"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => setActiveIndex(idx)}
              >
                <circle cx={c.x} cy={c.y} r="14" fill="transparent" />
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isSelected ? 6 : 4}
                  fill={isSelected ? "#34d399" : "#090b10"}
                  stroke="#34d399"
                  strokeWidth="2.5"
                />
                <text
                  x={c.x}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-zinc-400 text-[10px]"
                >
                  {c.point.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
