"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

interface RouteTab {
  label: string;
  href: string;
  exact?: boolean;
  also?: string[];
}

export function RouteTabs({ tabs, trailing }: { tabs: RouteTab[]; trailing?: React.ReactNode }) {
  const { t, text } = useI18n();
  const pathname = usePathname();
  return (
    <nav aria-label={t("Sections")} className="mb-4 flex flex-wrap gap-x-5 border-b">
      {tabs.map((tab) => {
        const active = (tab.exact ? pathname === tab.href : pathname.startsWith(tab.href)) || Boolean(tab.also?.some((p) => pathname.startsWith(p)));
        return (
          <Link
            aria-current={active ? "page" : undefined}
            key={tab.href}
            href={tab.href}
            className={cn(
              "-mb-px whitespace-nowrap inline-flex min-h-11 items-center border-b-2 text-sm lg:min-h-10",
              active ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {text(tab.label)}
          </Link>
        );
      })}
      {trailing && <div className="ms-auto flex items-center pb-1">{trailing}</div>}
    </nav>
  );
}
