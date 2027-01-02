"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@nayanjaiswal1/kit/ui/alert-dialog";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { setPlatformStaffRoleAction } from "./staff-actions";

interface DemoteStaffButtonProps {
  userId: string;
  name: string;
  isOwner?: boolean;
}

export function DemoteStaffButton({ userId, name, isOwner = false }: DemoteStaffButtonProps) {
  const { t, text } = useI18n();
  const [isPending, startTransition] = useTransition();

  function demote() {
    startTransition(async () => {
      const result = await setPlatformStaffRoleAction(userId, "user");
      if (result.ok) toast.success(t("{name} is no longer platform staff.", { name }));
      else toast.error(text(result.error ?? "Couldn't remove this person from staff."));
    });
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button disabled={isPending} size="sm" variant="ghost">
          {t("Remove")}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{isOwner ? t("Remove {name} as Platform owner?", { name }) : t("Remove {name} from platform staff?", { name })}</AlertDialogTitle>
          <AlertDialogDescription>
            {isOwner
              ? t("They lose the owner role and all platform console access, and are signed out everywhere. They keep their account and organization memberships. This is recorded in the audit log.")
              : t("They keep their account and organization memberships but lose access to the platform console.")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("Keep as staff")}</AlertDialogCancel>
          <AlertDialogAction onClick={demote}>{t("Remove from staff")}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
