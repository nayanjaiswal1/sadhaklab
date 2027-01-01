"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import ROUTES from "@/lib/routes";
import type { GroupTabKey } from "@/lib/groups/group-tabs";

interface Props {
  groupId: string;
  tabs: GroupTabKey[];
  testsLabel: string;
}

const TAB_LABELS: Record<GroupTabKey, string> = {
  members: "Members",
  courses: "Courses",
  progress: "Progress",
  analytics: "Analytics",
  tests: "Tests",
  homework: "Homework",
  grades: "Grades",
  admissions: "Admissions",
  chat: "Chat",
  mentoring: "Mentoring",
  import: "Import",
  projects: "Projects",
};

export function GroupTabs({ groupId, tabs, testsLabel }: Props) {
  const pathname = usePathname();

  return (
    <nav aria-label="Group sections" className="mb-6 flex flex-wrap gap-x-5 border-b border-border">
      {tabs.map((key) => {
        const href = ROUTES.groupTab(groupId, key);
        const isActive = key === "members" ? pathname === href : pathname.startsWith(href);
        return (
          <Link
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center -mb-px border-b-2 min-h-11 py-2 text-sm lg:min-h-0 font-medium transition-colors duration-fast whitespace-nowrap",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
            href={href}
            key={key}
          >
            {key === "tests" ? testsLabel : TAB_LABELS[key]}
          </Link>
        );
      })}
    </nav>
  );
}
