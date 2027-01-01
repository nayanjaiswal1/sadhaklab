"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";

import { Button } from "@nayanjaiswal1/kit/ui/button";

const PERIODS = [
  { value: "week", label: "This week" },
  { value: "month", label: "This month" },
  { value: "all", label: "All time" },
];

export function PeriodTabs({ active }: { active: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function select(value: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (value === "all") params.delete("period");
    else params.set("period", value);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div aria-label="Leaderboard period" className="segment-track" role="tablist">
      {PERIODS.map((p) => (
        <Button
          aria-selected={active === p.value}
          className="segment-item"
          key={p.value}
          role="tab"
          variant="unstyled"
          onClick={() => select(p.value)}
        >
          {p.label}
        </Button>
      ))}
    </div>
  );
}
