"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { useQueryState } from "nuqs";
import { MoreVertical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@nayanjaiswal1/kit/ui/dropdown-menu";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import {
  removeUserAction,
  resetUserPasswordAction,
  setAccountStatusAction,
  updateUserStatusAction,
} from "@/app/(app)/users/actions";
import { useActionTransition } from "@/lib/use-action-transition";

interface Props {
  userId: string;
  memberId: string;
  name: string;
  email: string;
  status: string;
  accountStatus: string;
  orgId: string;
  canManageFeatures: boolean;
}

type ConfirmAction = "reset" | "toggle" | "remove" | "lock";

export function UserActionsMenu({ userId, memberId, name, email, status, accountStatus, orgId, canManageFeatures }: Props) {
  const { t, text } = useI18n();
  const [, setManageRolesId] = useQueryState("manageRoles");
  const [, setManageFeaturesId] = useQueryState("manageFeatures");
  const [, setEditTitleId] = useQueryState("editTitle");
  const [isPending, startTransition] = useActionTransition();
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null);
  const willSuspend = status !== "suspended";
  const willLock = accountStatus === "active";

  function handleResetPassword() {
    startTransition(async () => {
      const result = await resetUserPasswordAction(email);
      if (result.error) toast.error(text(result.error));
      else toast.success(t("Password reset email sent."));
    });
  }

  function handleToggleStatus() {
    const next = willSuspend ? "suspended" : "active";
    startTransition(async () => {
      const result = await updateUserStatusAction(orgId, memberId, next);
      if (result.error) toast.error(text(result.error));
      else toast.success(next === "suspended" ? t("{name} suspended.", { name }) : t("{name} activated.", { name }));
    });
  }

  function handleLockAccount() {
    const next = willLock ? "suspended" : "active";
    startTransition(async () => {
      const result = await setAccountStatusAction(userId, next);
      if (result.error) toast.error(text(result.error));
      else toast.success(willLock ? t("{name}'s account locked.", { name }) : t("{name}'s account unlocked.", { name }));
    });
  }

  function handleRemove() {
    startTransition(async () => {
      const result = await removeUserAction(orgId, memberId);
      if (result.error) toast.error(text(result.error));
      else toast.success(t("{name} removed from organization.", { name }));
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button aria-label={t("Actions for {name}", { name })} className="touch-target" size="sm" variant="ghost">
            <MoreVertical aria-hidden className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => void setManageRolesId(userId)}>
            {t("Manage roles")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void setEditTitleId(userId)}>
            {t("Set title")}
          </DropdownMenuItem>
          {canManageFeatures && (
            <DropdownMenuItem onSelect={() => void setManageFeaturesId(userId)}>
              {t("Manage features")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem disabled={isPending} onSelect={() => setConfirmAction("reset")}>
            {t("Reset password")}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isPending} onSelect={() => setConfirmAction("toggle")}>
            {status === "suspended" ? t("Activate in org") : t("Suspend from org")}
          </DropdownMenuItem>
          <DropdownMenuItem disabled={isPending} onSelect={() => setConfirmAction("lock")}>
            {willLock ? t("Lock account") : t("Unlock account")}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-destructive focus:text-destructive"
            disabled={isPending}
            onSelect={() => setConfirmAction("remove")}
          >
            {t("Remove from organization")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmDialog
        confirmLabel={t("Send reset email")}
        description={t("This sends a password reset email to {email}.", { email })}
        open={confirmAction === "reset"}
        pending={isPending}
        title={t("Reset password?")}
        onConfirm={handleResetPassword}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      />
      <ConfirmDialog
        confirmLabel={willSuspend ? t("Suspend") : t("Activate")}
        description={
          willSuspend
            ? t("{name} will lose access to the organization until reactivated.", { name })
            : t("{name} will regain access to the organization.", { name })
        }
        destructive={willSuspend}
        open={confirmAction === "toggle"}
        pending={isPending}
        title={willSuspend ? t("Suspend {name}?", { name }) : t("Activate {name}?", { name })}
        onConfirm={handleToggleStatus}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      />
      <ConfirmDialog
        confirmLabel={willLock ? t("Lock account") : t("Unlock account")}
        description={
          willLock
            ? t("{name} will be signed out everywhere and blocked from signing in again in every organization, not just this one. Their data is kept and this can be undone.", { name })
            : t("{name} will be able to sign in again. They will need to sign in fresh; existing sessions are not restored.", { name })
        }
        destructive={willLock}
        open={confirmAction === "lock"}
        pending={isPending}
        title={willLock ? t("Lock {name}'s account?", { name }) : t("Unlock {name}'s account?", { name })}
        onConfirm={handleLockAccount}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      />
      <ConfirmDialog
        destructive
        confirmLabel={t("Remove")}
        description={t("{name} will lose all access to this organization's courses, groups, and content. This can't be undone.", { name })}
        open={confirmAction === "remove"}
        pending={isPending}
        title={t("Remove {name} from organization?", { name })}
        onConfirm={handleRemove}
        onOpenChange={(open) => !open && setConfirmAction(null)}
      />
    </>
  );
}
