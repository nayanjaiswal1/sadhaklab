"use client";

import { useI18n } from "@/lib/i18n/context";
import { CalendarDays, History, Timer } from "lucide-react";
import { formatDuration } from "@/lib/mentoring/format";

interface Props {
  lastActiveAt: string | null;
  totalMentorshipHours: number | null;
  joinedAt: string;
}

export function MentorMetadataCard({ lastActiveAt, totalMentorshipHours, joinedAt }: Props) {
  const { formatDate, formatRelative } = useI18n();
  const lastActiveLabel = lastActiveAt ? formatRelative(lastActiveAt) : null;
  const hoursLabel = formatDuration(totalMentorshipHours);

  return (
    <section className="card-raised">
      <h2 className="subsection-title mb-4">Details</h2>
      <div className="flex flex-col gap-3">
        {lastActiveLabel && (
          <p className="flex items-center gap-2 text-sm text-foreground">
            <History aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            Last active {lastActiveLabel}
          </p>
        )}
        {hoursLabel && (
          <p className="flex items-center gap-2 text-sm text-foreground">
            <Timer aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
            {hoursLabel} of mentorship delivered
          </p>
        )}
        <p className="flex items-center gap-2 text-sm text-foreground">
          <CalendarDays aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
          Joined {formatDate(joinedAt)}
        </p>
      </div>
    </section>
  );
}
