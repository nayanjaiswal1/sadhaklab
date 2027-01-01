"use client";

import Link from "next/link";
import { AccessGate } from "@/components/shared/access-gate";
import { LEARN_HUB_GROUPS, TEACHING_HUB_GROUPS, useVisibleNavGroups } from "@/lib/nav";

const CATALOGUES = {
  learn: LEARN_HUB_GROUPS,
  teach: TEACHING_HUB_GROUPS,
} as const;

interface NavHubGridProps {
  catalogue: keyof typeof CATALOGUES;
  stats?: Record<string, string>;
}

export function NavHubGrid({ catalogue, stats = {} }: NavHubGridProps) {
  const groups = useVisibleNavGroups(CATALOGUES[catalogue]);

  if (groups.length === 0) {
    return (
      <div className="empty-state">
        <p className="text-muted-foreground">Nothing here yet for your role.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="section-title">{group.label}</h2>
          <ul className="mt-2 grid list-none gap-x-8 md:grid-cols-2">
            {group.items.map((item) => {
              const detail = [stats[item.href], item.description].filter(Boolean).join(" · ");
              const row = (
                <Link
                  className="group flex min-h-11 min-w-0 flex-1 items-start gap-3 rounded-md py-3 hover:no-underline"
                  href={item.href}
                >
                  <item.icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground group-hover:text-primary" />
                  <span className="min-w-0">
                    <span className="block font-medium text-foreground group-hover:text-primary">{item.label}</span>
                    {detail && <span className="block text-sm text-muted-foreground">{detail}</span>}
                  </span>
                </Link>
              );

              return (
                <li className="flex border-b border-border" key={item.href}>
                  {item.feature ? (
                    <AccessGate feature={item.feature} mode={item.mode ?? "badge"}>
                      {row}
                    </AccessGate>
                  ) : (
                    row
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
