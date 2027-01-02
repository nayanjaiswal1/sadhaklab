"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { startViewAsAction } from "@/app/actions/view-as-actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@nayanjaiswal1/kit/ui/alert-dialog";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { LabeledField } from "@/components/shared/labeled-field";
import { VIEW_AS_REASON_MAX } from "@/lib/view-as";

interface ViewAsButtonProps {
  userId: string;
  name: string;
}

export function ViewAsButton({ userId, name }: ViewAsButtonProps) {
  const { t, text } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await startViewAsAction(userId, reason);
      if (result?.error) toast.error(result.fieldErrors?.reason ?? text(result.error));
    });

  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm" variant="outline">
        {t("View as user")}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="modal-responsive">
          <AlertDialogHeader>
            <AlertDialogTitle>{t("View the app as {name}?", { name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("You see exactly what they see for 30 minutes, read-only: nothing you do changes their account. The start and end are written to the audit log and shown to {name} in their security settings.", { name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <LabeledField htmlFor="view-as-reason" label={t("Reason")}>
            <Input
              id="view-as-reason"
              maxLength={VIEW_AS_REASON_MAX}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("Ticket number and what to check")}
              value={reason}
            />
          </LabeledField>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending || reason.trim() === ""}
              onClick={(e) => {
                e.preventDefault();
                confirm();
              }}
            >
              {t("Start viewing")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
