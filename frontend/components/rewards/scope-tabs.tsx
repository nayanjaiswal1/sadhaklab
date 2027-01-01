"use client";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { useRouter, usePathname } from "next/navigation";

export type LeaderboardScope = "global" | "org" | "group" | "course" | "feature";

interface ScopeTab {
  scope: LeaderboardScope;
  label: string;
  scopeId?: string;
  featureType?: string;
}

interface ScopeTabsProps {
  tabs: ScopeTab[];
  activeScope: LeaderboardScope;
  activeScopeId?: string;
  activeFeatureType?: string;
}

export function ScopeTabs({ tabs, activeScope, activeScopeId, activeFeatureType }: ScopeTabsProps) {
  const router = useRouter();
  const pathname = usePathname();

  function isActive(tab: ScopeTab) {
    if (tab.scope !== activeScope) return false;
    if (tab.scopeId !== activeScopeId) return false;
    if (tab.featureType !== activeFeatureType) return false;
    return true;
  }

  function handleSelect(tab: ScopeTab) {
    const params = new URLSearchParams({ scope: tab.scope });
    if (tab.scopeId) params.set("scope_id", tab.scopeId);
    if (tab.featureType) params.set("feature_type", tab.featureType);
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div
      aria-label="Leaderboard scope"
      className="segment-track max-w-full overflow-x-auto"
      role="tablist"
    >
      {tabs.map((tab) => {
        const active = isActive(tab);
        return (
          <Button aria-selected={active}
            className="segment-item"
            key={`${tab.scope}-${tab.scopeId ?? ""}-${tab.featureType ?? ""}`}
            role="tab"
            variant="unstyled"
            onClick={() => handleSelect(tab)}
          >
            {tab.label}
          </Button>
        );
      })}
    </div>
  );
}
