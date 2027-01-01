import Link from "next/link";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { reportQuery, SKILL_MONTHS, type SkillFilters } from "@/lib/orgs/reports";

interface SkillMonthsSwitchProps {
  filters: SkillFilters;
  href: string;
}

export function SkillMonthsSwitch({ filters, href }: SkillMonthsSwitchProps) {
  return (
    <div className="segment-track w-fit">
      {SKILL_MONTHS.map((m) => {
        const active = String(m) === filters.months;
        return (
          <Button asChild className="segment-item" key={m} variant="unstyled">
            <Link aria-current={active ? "page" : undefined} href={`${href}${reportQuery({ ...filters, months: String(m), cursor: undefined })}`}>{m} months</Link>
          </Button>
        );
      })}
    </div>
  );
}
