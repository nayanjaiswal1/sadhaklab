"use client";

import { useI18n } from "@/lib/i18n/context";
import { Hourglass } from "lucide-react";

import { CancelChangeRequestButton } from "@/components/change-requests/cancel-change-request-button";
import { summarizeChangeRequest, type ChangeRequest } from "@/lib/change-requests";

interface PendingApprovalBannerProps {
  orgId: string;
  requests: ChangeRequest[];
}

export function PendingApprovalBanner({ orgId, requests }: PendingApprovalBannerProps) {
  const { t, formatRelative } = useI18n();
  if (requests.length === 0) return null;
  return (
    <section aria-label={t("Awaiting platform approval")} className="card-base space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Hourglass aria-hidden className="size-4 text-muted-foreground" />
        <h2 className="subsection-title">{t("Awaiting platform approval")}</h2>
      </div>
      <ul className="list-stack">
        {requests.map((r) => (
          <li className="flex flex-wrap items-center justify-between gap-2" key={r.id}>
            <div className="min-w-0">
              <p className="text-sm text-foreground">{summarizeChangeRequest(r)}</p>
              <p className="text-xs text-muted-foreground">
                {t("Requested {created} by {name}", { created: formatRelative(r.created_at), name: r.requested_by.name })}
              </p>
            </div>
            <CancelChangeRequestButton orgId={orgId} requestId={r.id} />
          </li>
        ))}
      </ul>
    </section>
  );
}
