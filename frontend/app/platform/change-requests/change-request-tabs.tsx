"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { usePathname } from "next/navigation";

import ROUTES from "@/lib/routes";

const TAB_WIDTH = { width: "6.5rem" } as const;

const TABS = [
  { label: "Pending", href: ROUTES.PLATFORM_CHANGE_REQUESTS },
  { label: "History", href: ROUTES.PLATFORM_CHANGE_REQUESTS_HISTORY },
];

export function ChangeRequestTabs() {
  const { t, text } = useI18n();
  const pathname = usePathname();
  const active = pathname.startsWith(ROUTES.PLATFORM_CHANGE_REQUESTS_HISTORY) ? 1 : 0;
  return (
    <nav aria-label={t("Change request views")} className="segmented mt-6">
      <span aria-hidden className="segmented-pill" style={{ "--i": active, ...TAB_WIDTH } as React.CSSProperties} />
      {TABS.map((tab, i) => (
        <Link
          aria-current={i === active ? "page" : undefined}
          className="segmented-item text-sm font-medium"
          href={tab.href}
          key={tab.href}
          style={TAB_WIDTH}
        >
          {text(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
