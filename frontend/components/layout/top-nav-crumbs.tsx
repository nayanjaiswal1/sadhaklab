"use client";

import { Fragment } from "react";
import { ChevronRight, FileText } from "lucide-react";
import { TopNavMenuContent } from "@/components/layout/top-nav-menu";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { DropdownMenu, DropdownMenuTrigger } from "@nayanjaiswal1/kit/ui/dropdown-menu";
import { siblingsOf } from "@/lib/finder/groups";
import type { FinderGroup } from "@/lib/finder/scope-actions";
import type { NavGroup } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

type Item = NavGroup["items"][number];

interface Crumb {
  href: string;
  label: string;
  current: boolean;
}

interface TopNavCrumbsProps {
  crumbs: Crumb[];
  allItems: Item[];
  scope: FinderGroup[];
  onMenuOpen: () => void;
}

/** VS Code style path: every part is shown, and each opens the list of what sits beside it. */
export function TopNavCrumbs({ crumbs, allItems, scope, onMenuOpen }: TopNavCrumbsProps) {
  const { t, text } = useI18n();
  return (
    <nav aria-label={t("Breadcrumb")} className="pointer-events-none flex min-w-0 flex-1 items-center">
      <ol className="flex min-w-0 items-center text-sm">
        {crumbs.map((c, i) => {
          const parent = c.href.slice(0, c.href.lastIndexOf("/"));
          const siblings = siblingsOf(parent, allItems, scope);
          // A record page is often in no list; it still has to show in its own.
          const items = siblings.some((s) => s.href === c.href) ? siblings : [{ label: c.label, href: c.href, icon: FileText }, ...siblings];
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={c.href}>
              {i > 0 && (
                <li aria-hidden className="shrink-0">
                  <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                </li>
              )}
              <li className={last ? "min-w-0" : "max-w-40 shrink-0"}>
                <DropdownMenu onOpenChange={(next) => next && onMenuOpen()}>
                  <DropdownMenuTrigger asChild>
                    <Button
                      aria-current={last ? "page" : undefined}
                      className={cn("pointer-events-auto h-8 max-w-full px-1.5 text-sm", last ? "font-medium text-foreground" : "text-muted-foreground")}
                      type="button"
                      variant="ghost"
                    >
                      <span className="truncate">{text(c.label)}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <TopNavMenuContent
                    menus={[{ label: crumbs[i - 1]?.label ?? "Pages", sections: [{ items }] }]}
                    onPath={(item) => item.href.split("#")[0] === c.href}
                  />
                </DropdownMenu>
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
