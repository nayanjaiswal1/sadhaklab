"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { BulkActionsBar } from "@nayanjaiswal1/kit/ui/bulk-actions-bar";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { useHasPermission } from "@/lib/auth/permissions";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { bulkRemoveUsersAction, bulkUpdateUserStatusAction } from "@/app/(app)/users/actions";

interface Props {
  orgId: string;
  memberIds: string[];
  count: number;
  onDone: () => void;
}

type ConfirmAction = "suspend" | "remove";

export function UserBulkActions({ orgId, memberIds, count, onDone }: Props) {
  const { t, text, plural } = useI18n();
  const canManageMembers = useHasPermission(PERMISSIONS.ADMIN.MANAGE_MEMBERS);
  const [isPending, startTransition] = useTransition();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);

  if (!canManageMembers) return null;

  function runBulk(action: () => Promise<{ error?: string }>, successMessage: string) {
    startTransition(async () => {
      const result = await action();
      if (result.error) toast.error(text(result.error));
      else toast.success(successMessage);
      setConfirmAction(null);
      onDone();
    });
  }

  function handleActivate() {
    runBulk(
      () => bulkUpdateUserStatusAction(orgId, memberIds, "active"),
      plural({ one: "{count} user activated.", other: "{count} users activated." }, count),
    );
  }

  function handleSuspend() {
    runBulk(
      () => bulkUpdateUserStatusAction(orgId, memberIds, "suspended"),
      plural({ one: "{count} user suspended.", other: "{count} users suspended." }, count),
    );
  }

  function handleRemove() {
    runBulk(
      () => bulkRemoveUsersAction(orgId, memberIds),
      plural({ one: "{count} user removed.", other: "{count} users removed." }, count),
    );
  }

  return (
    <>
      <BulkActionsBar
        actions={[
          { label: t("Activate ({count})", { count }), disabled: isPending, onClick: handleActivate },
          { label: t("Suspend ({count})", { count }), disabled: isPending, onClick: () => setConfirmAction("suspend") },
          {
            label: t("Remove ({count})", { count }),
            disabled: isPending,
            variant: "destructive",
            onClick: () => setConfirmAction("remove"),
          },
        ]}
        count={count}
        onClear={onDone}
      />
      <ConfirmDialog
        destructive
        confirmLabel={t("Suspend")}
        description={plural({ one: "{count} user will lose access to the organization until reactivated.", other: "{count} users will lose access to the organization until reactivated." }, count)}
        open={confirmAction === "suspend"}
        pending={isPending}
        title={plural({ one: "Suspend {count} user?", other: "Suspend {count} users?" }, count)}
        onConfirm={handleSuspend}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      />
      <ConfirmDialog
        destructive
        confirmLabel={t("Remove")}
        description={plural({ one: "{count} user will lose all access to this organization's courses, groups, and content. This can't be undone.", other: "{count} users will lose all access to this organization's courses, groups, and content. This can't be undone." }, count)}
        open={confirmAction === "remove"}
        pending={isPending}
        title={plural({ one: "Remove {count} user from organization?", other: "Remove {count} users from organization?" }, count)}
        onConfirm={handleRemove}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      />
    </>
  );
}
