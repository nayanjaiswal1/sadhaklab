"use client";

import { ChevronDown } from "lucide-react";
import { HoverPrefetchLink } from "@/components/layout/hover-prefetch-link";
import { usePathname } from "next/navigation";
import { AccessGate } from "@/components/shared/access-gate";
import { NavLinkHint } from "@/components/layout/nav-link-hint";
import { LEARN_HUB_GROUPS, drawerGroups, isOnNavItem, useLeadView, useVisibleNavGroups, withPlatformGroups } from "@/lib/nav";
import { isPlatformStaff } from "@/lib/platform";
import { platformGroupsFor } from "@/lib/platform-nav";
import { cn } from "@/lib/utils";
import type { AuthUser } from "@/lib/server/auth";
import { useI18n } from "@/lib/i18n/context";

interface Props {
  onNavigate?: () => void;
  collapsed?: boolean;
  user?: AuthUser | null;
  drawer?: boolean;
}

export function SidebarNavContent({ onNavigate, collapsed = false, user, drawer = false }: Props) {
  const { text } = useI18n();
  const groups = useVisibleNavGroups();
  const learnGroups = useVisibleNavGroups(LEARN_HUB_GROUPS);
  const pathname = usePathname();

  const lead = useLeadView();
  const platform = user && isPlatformStaff(user) ? platformGroupsFor(user) : [];
  const visibleGroups = drawer ? drawerGroups(groups, learnGroups, lead, platform) : withPlatformGroups(groups, user);
  const isAside = (label?: string) => drawer && lead !== "learning" && learnGroups.some((g) => g.label === label);

  return (
    <div className="flex flex-col gap-4 flex-1 min-h-0 overflow-y-auto px-3 py-6 me-1">
      {visibleGroups.map((group, i) => (
        <details className="group/nav" key={`${group.label ?? "group"}-${i}-${collapsed}`} open={!isAside(group.label)}>
          {group.label && !collapsed ? (
            <summary className={cn("flex cursor-pointer list-none items-center justify-between rounded-md px-3 py-1 section-label hover:text-foreground [&::-webkit-details-marker]:hidden", drawer && "min-h-11")}>
              {text(group.label)}
              <ChevronDown aria-hidden className="h-3.5 w-3.5 -rotate-90 transition-transform duration-fast group-open/nav:rotate-0" />
            </summary>
          ) : (
            <summary className="hidden" />
          )}
          <div className="mt-1 flex flex-col gap-1">
          {group.items.map((item) => {
            const isActive = isOnNavItem(item, pathname);

            const link = (
              <HoverPrefetchLink
                aria-current={isActive ? "page" : undefined}
                aria-label={collapsed ? text(item.label) : undefined}
                className={cn(
                  "relative flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  drawer && "min-h-11",
                  collapsed && "justify-center px-0",
                  item.feature && !collapsed && "flex-1 min-w-0",
                  isActive
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-sidebar-foreground hover:bg-accent/60 hover:text-accent-foreground",
                )}
                href={item.href}
                key={item.href}
                title={collapsed ? text(item.label) : undefined}
                onClick={onNavigate}
              >
                <span className="relative inline-flex shrink-0">
                  <item.icon aria-hidden className="h-4 w-4 scale-90" />
                  {collapsed && <NavLinkHint className="-end-0.5 -top-0.5" />}
                </span>
                {!collapsed && (
                  <>
                    {text(item.label)}
                    <NavLinkHint className="end-1 top-1/2 -translate-y-1/2" />
                  </>
                )}
              </HoverPrefetchLink>
            );

            if (!item.feature) return link;

            return (
              <AccessGate collapsed={collapsed} feature={item.feature} key={item.href} mode={item.mode ?? "badge"}>
                {link}
              </AccessGate>
            );
          })}
          </div>
        </details>
      ))}
    </div>
  );
}
