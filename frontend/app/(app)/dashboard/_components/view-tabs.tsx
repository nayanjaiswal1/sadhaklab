"use client";

import Link from "next/link";

import { saveDashboardViewAction } from "@/lib/dashboard/view-actions";
import type { DashboardView } from "@/lib/dashboard/views";
import ROUTES from "@/lib/routes";

interface ViewTabsProps {
  current: DashboardView;
  tabs: { view: DashboardView; label: string }[];
  label: string;
}

const ITEM = { width: "7.5rem" } as const;

export function ViewTabs({ current, tabs, label }: ViewTabsProps) {
  const index = Math.max(0, tabs.findIndex((tab) => tab.view === current));
  return (
    <nav aria-label={label} className="max-w-full overflow-x-auto">
      <div className="segmented">
        <span aria-hidden className="segmented-pill" style={{ "--i": index, ...ITEM } as React.CSSProperties} />
        {tabs.map((tab) => (
          <Link
            aria-current={tab.view === current ? "page" : undefined}
            className="segmented-item justify-center whitespace-nowrap text-sm"
            href={ROUTES.dashboardView(tab.view)}
            key={tab.view}
            style={ITEM}
            onClick={() => void saveDashboardViewAction(tab.view)}
          >
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
