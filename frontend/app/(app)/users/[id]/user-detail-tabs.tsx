"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link"
import type { ReactNode } from "react"
import ROUTES from "@/lib/routes"
import { cn } from "@/lib/utils"
import type { TabValue } from "@/app/(app)/users/[id]/types"

interface TabDef {
  value: TabValue
  label: string
  content: ReactNode
}

export function UserDetailTabs({ tabs, active, userId }: { tabs: TabDef[]; active: TabValue; userId: string }) {
  const { t, text } = useI18n();
  return (
    <div className="mt-8">
      <nav aria-label={t("User sections")} className="inline-flex rounded-lg bg-muted p-1">
        {tabs.map((tab) => (
          <Link
            aria-current={tab.value === active ? "page" : undefined}
            className={cn(
              "touch-target-dense rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-fast ease-smooth",
              tab.value === active ? "bg-background text-foreground shadow-raised" : "text-muted-foreground hover:text-foreground",
            )}
            href={ROUTES.userDetailTab(userId, tab.value)}
            key={tab.value}
          >
            {text(tab.label)}
          </Link>
        ))}
      </nav>
      <div className="mt-4">{tabs.find((tab) => tab.value === active)?.content}</div>
    </div>
  )
}
