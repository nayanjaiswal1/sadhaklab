interface SparklineProps {
  values: number[];
  label: string;
}

export function Sparkline({ values, label }: SparklineProps) {
  const peak = Math.max(1, ...values);
  const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 100},${22 - (v / peak) * 20}`).join(" ");
  return (
    <svg aria-label={label} className="h-6 w-28 shrink-0 text-primary" preserveAspectRatio="none" role="img" viewBox="0 0 100 24">
      <polyline fill="none" points={points} stroke="currentColor" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
