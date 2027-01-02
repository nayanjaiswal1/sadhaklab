"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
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
} from "@nayanjaiswal1/kit/ui/alert-dialog";
import { Button, buttonVariants } from "@nayanjaiswal1/kit/ui/button";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { LabeledField } from "@/components/shared/labeled-field";
import { STATUS_REASON_MAX } from "@/lib/platform-users";
import { cn } from "@/lib/utils";
import { setUserStatusAction } from "./actions";

interface StatusControlProps {
  userId: string;
  name: string;
  suspended: boolean;
}

export function StatusControl({ userId, name, suspended }: StatusControlProps) {
  const { t, text } = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isPending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await setUserStatusAction(userId, suspended ? "active" : "suspended", reason);
      if (result.error) toast.error(text(result.error));
      else toast.success(suspended ? t("{name} restored.", { name }) : t("{name} suspended and signed out.", { name }));
      setOpen(false);
      setReason("");
    });

  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm" variant={suspended ? "outline" : "destructive"}>
        {suspended ? t("Restore account") : t("Suspend account")}
      </Button>
      <AlertDialog open={open} onOpenChange={setOpen}>
        <AlertDialogContent className="modal-responsive">
          <AlertDialogHeader>
            <AlertDialogTitle>{suspended ? t("Restore this account?") : t("Suspend this account?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {suspended
                ? t("{name} will be able to sign in to every organization again.", { name })
                : t("{name} is signed out everywhere and cannot sign in to any organization until restored.", { name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {!suspended && (
            <LabeledField htmlFor="status-reason" label={t("Reason (optional, kept in the audit log)")}>
              <Input
                id="status-reason"
                maxLength={STATUS_REASON_MAX}
                onChange={(e) => setReason(e.target.value)}
                value={reason}
              />
            </LabeledField>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              className={cn(!suspended && buttonVariants({ variant: "destructive" }))}
              disabled={isPending}
              onClick={(e) => {
                e.preventDefault();
                confirm();
              }}
            >
              {suspended ? t("Restore") : t("Suspend")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
