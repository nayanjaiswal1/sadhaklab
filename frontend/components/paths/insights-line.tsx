"use client";

import { useI18n } from "@/lib/i18n/context";
import type { Insights } from "@/lib/paths/insights";

const W = 600;
const H = 160;
const PAD = 8;

export function InsightLine({ series }: { series: Insights["series"] }) {
  const { formatDate } = useI18n();
  const peak = Math.max(1, ...series.map((p) => p.total));
  const x = (i: number) => PAD + (i / Math.max(1, series.length - 1)) * (W - PAD * 2);
  const y = (total: number) => H - PAD - (total / peak) * (H - PAD * 2);
  const line = series.map((p, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)} ${y(p.total).toFixed(1)}`).join(" ");
  const end = series[series.length - 1];

  return (
    <figure className="flex flex-col gap-1.5">
      {/* eslint-disable-next-line jsx-a11y/prefer-tag-over-role -- inline SVG needs its theme tokens and animation; an <img> would lose both */}
      <svg aria-label={`Total solved over time, ${end.total} so far`} className="w-full" role="img" viewBox={`0 0 ${W} ${H}`}>
        <line className="stroke-border" strokeWidth={1} x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} />
        <path className="fill-success/10" d={`${line} L${x(series.length - 1)} ${H - PAD} L${x(0)} ${H - PAD} Z`} />
        <path className="fill-none stroke-success" d={line} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} style={{ vectorEffect: "non-scaling-stroke" }} />
        <circle className="fill-success stroke-card" cx={x(series.length - 1)} cy={y(end.total)} r={5} strokeWidth={2} />
      </svg>
      <figcaption className="flex justify-between text-xs text-muted-foreground">
        <span>{formatDate(`${series[0].date}T12:00:00`, { month: "short", day: "numeric", timeZone: undefined })}</span>
        <span className="font-medium tabular-nums text-foreground">{end.total} solved</span>
        <span>Today</span>
      </figcaption>
    </figure>
  );
}
