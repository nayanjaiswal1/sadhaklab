"use client";

import Link from "next/link";
import {
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
} from "@nayanjaiswal1/kit/ui/dropdown-menu";
import type { NavGroup } from "@/lib/nav";
import type { StripMenu } from "@/lib/nav-strip";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/context";

type Item = NavGroup["items"][number];

/** Short areas share a column until it holds this many links. */
const COLUMN_ITEMS = 13;
/** An area split into more groups than this is listed under its own name, so headings don't outnumber links. */
const MAX_GROUP_HEADINGS = 3;

const groupsOf = (menu: StripMenu): NavGroup[] =>
  menu.sections.length > MAX_GROUP_HEADINGS
    ? [{ label: menu.label, items: menu.sections.flatMap((s) => s.items) }]
    : menu.sections.map((s) => ({ ...s, label: s.label ?? menu.label }));

function columnsOf(menus: StripMenu[]): NavGroup[][] {
  const columns: { groups: NavGroup[]; size: number }[] = [];
  for (const menu of menus) {
    const groups = groupsOf(menu);
    const size = groups.reduce((n, g) => n + g.items.length, 0);
    if (size === 0) continue;
    const last = columns.at(-1);
    if (last && last.size + size <= COLUMN_ITEMS) {
      last.groups.push(...groups);
      last.size += size;
    } else {
      columns.push({ groups, size });
    }
  }
  return columns.map((c) => c.groups);
}

interface TopNavMenuContentProps {
  menus: StripMenu[];
  onPath: (item: Item) => boolean;
}

export function TopNavMenuContent({ menus, onPath }: TopNavMenuContentProps) {
  const { t, text } = useI18n();
  const columns = columnsOf(menus);
  return (
    <DropdownMenuContent
      align="start"
      className="max-h-(--radix-dropdown-menu-content-available-height) w-auto max-w-(--radix-dropdown-menu-content-available-width) overflow-auto p-0"
      sideOffset={8}
    >
      <div className="flex divide-x divide-border">
        {columns.map((groups) => (
          <div className="flex w-56 shrink-0 flex-col gap-4 p-3" key={groups.map((g) => g.label).join()}>
            {groups.map((group) => (
              <DropdownMenuGroup key={group.label}>
                <DropdownMenuLabel className="px-2 pb-1.5 pt-0 text-xs font-semibold text-muted-foreground">
                  {group.label && text(group.label)}
                </DropdownMenuLabel>
                {group.items.map((item) => (
                  <DropdownMenuItem
                    asChild
                    className={cn(
                      "h-8 gap-2.5 px-2 text-foreground no-underline",
                      onPath(item) && "bg-primary/10 text-primary focus:bg-primary/15 focus:text-primary",
                    )}
                    key={item.href}
                  >
                    <Link aria-current={onPath(item) ? "page" : undefined} href={item.href} title={item.description && text(item.description)}>
                      <item.icon aria-hidden className={cn("h-4 w-4 shrink-0", onPath(item) ? "text-primary" : "text-muted-foreground")} />
                      <span className="truncate text-sm">{text(item.label)}</span>
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            ))}
          </div>
        ))}
      </div>
      {columns.length === 0 && <DropdownMenuItem disabled>{t("Nothing else here")}</DropdownMenuItem>}
    </DropdownMenuContent>
  );
}
