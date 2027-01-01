import Link from "next/link";
import ROUTES from "@/lib/routes";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "calendar", label: "Calendar", href: ROUTES.CALENDAR },
  { key: "sessions", label: "My sessions", href: ROUTES.CALENDAR_SESSIONS },
] as const;

interface CalendarHeaderProps {
  active: (typeof TABS)[number]["key"];
  showSessions: boolean;
}

export function CalendarHeader({ active, showSessions }: CalendarHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="page-title">Calendar</h1>
        <p className="hidden text-muted-foreground sm:block">Your classes, sessions, deadlines and tasks.</p>
      </div>
      {showSessions && (
        <nav aria-label="Calendar sections" className="-mb-px flex w-full gap-6 border-b border-border sm:w-auto sm:border-b-0">
          {TABS.map((tab) => (
            <Link
              aria-current={tab.key === active ? "page" : undefined}
              className={cn(
                "-mb-px flex min-h-11 items-center border-b-2 text-sm font-medium hover:no-underline",
                tab.key === active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
              href={tab.href}
              key={tab.key}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
