"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import { useInfinitePage } from "@/lib/use-infinite-page";
import { shortId, type PendingApproval } from "@/lib/content-approval";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import {
  approveReleaseAction,
  loadMorePendingAction,
} from "@/app/(app)/org/settings/content-approval/actions";
import { RejectReleaseDialog } from "@/app/(app)/org/settings/content-approval/reject-release-dialog";

interface PendingApprovalsProps {
  page: Page<PendingApproval>;
}

interface RowProps {
  item: PendingApproval;
  onDecided: () => void;
}

function PendingRow({ item, onDecided }: RowProps) {
  const { t, text, formatRelative } = useI18n();
  const [isPending, startTransition] = useTransition();
  const { release } = item;
  const summary = `${item.course_slug}, release #${release.seq}`;

  function approve() {
    startTransition(async () => {
      const result = await approveReleaseAction(release.id);
      if (!result.ok) {
        toast.error(text(result.error ?? "Couldn't approve this release."));
        return;
      }
      toast.success(t("Release approved."));
      onDecided();
    });
  }

  return (
    <li className="card-base flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium text-foreground">{summary}</p>
        <p className="break-all font-mono text-xs text-muted-foreground">{t("Digest {digest}", { digest: shortId(release.digest) })}</p>
        <p className="mt-1 text-xs text-muted-foreground">{item.submitter_name
            ? t("Submitted by {name} {when}", { name: item.submitter_name, when: formatRelative(item.submitted_at) })
            : t("Submitted {when}", { when: formatRelative(item.submitted_at) })}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <RejectReleaseDialog disabled={isPending} releaseId={release.id} summary={summary} onRejected={onDecided} />
        <Button disabled={isPending} size="sm" onClick={approve}>
          {isPending ? t("Approving…") : t("Approve")}
        </Button>
      </div>
    </li>
  );
}

export function PendingApprovals({ page }: PendingApprovalsProps) {
  const { t } = useI18n();
  const { items, hasMore, loading, fetchNext, setItems } = useInfinitePage(page, loadMorePendingAction);

  if (items.length === 0 && !hasMore) {
    return (
      <div className="empty-state">
        <p className="text-sm text-muted-foreground">{t("No course versions are waiting for approval.")}</p>
      </div>
    );
  }

  return (
    <>
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <PendingRow
            item={item}
            key={item.release.id}
            onDecided={() => setItems((all) => all.filter((i) => i.release.id !== item.release.id))}
          />
        ))}
      </ul>
      <InfiniteSentinel hasMore={hasMore} loading={loading} onVisible={fetchNext} />
    </>
  );
}
