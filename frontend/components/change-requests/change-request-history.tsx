"use client";

import { useI18n } from "@/lib/i18n/context";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { summarizeChangeRequest, type ChangeRequest, type ChangeRequestStatus } from "@/lib/change-requests";

const STATUS_LABEL: Record<ChangeRequestStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

interface ChangeRequestHistoryProps {
  requests: ChangeRequest[];
  showOrg?: boolean;
  heading?: string | null;
}

export function ChangeRequestHistory({ requests, showOrg = false, heading = "Recent decisions" }: ChangeRequestHistoryProps) {
  const { t, text, formatRelative } = useI18n();
  if (requests.length === 0) return null;
  return (
    <section aria-label={t("Recent decisions")} className="space-y-3">
      {heading && <h2 className="subsection-title">{text(heading)}</h2>}
      <ul className="list-stack">
        {requests.map((r) => (
          <li className="card-base p-4" key={r.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="min-w-0 text-sm text-foreground">{showOrg ? `${r.org_name}: ` : ""}{summarizeChangeRequest(r)}</p>
              <Badge variant={r.status === "approved" ? "default" : "outline"}>{text(STATUS_LABEL[r.status])}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {r.decided_at && r.decided_by
                ? t("Decided {when} by {name}", { when: formatRelative(r.decided_at), name: r.decided_by.name })
                : r.decided_at
                  ? t("Decided {when}", { when: formatRelative(r.decided_at) })
                  : t("Requested {when}", { when: formatRelative(r.created_at) })}
            </p>
            {r.decision_note && <p className="mt-2 whitespace-pre-line text-sm text-foreground">{r.decision_note}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}
