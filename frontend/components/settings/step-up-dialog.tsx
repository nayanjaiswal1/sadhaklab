"use client";

import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";

import { sendStepUpCodeAction } from "@/app/(app)/settings/security/actions";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Input } from "@nayanjaiswal1/kit/ui/input";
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
import type { StepUp, StepUpFactors } from "@/lib/auth/step-up";
import { useI18n } from "@/lib/i18n/context";

const EMPTY: StepUp = { password: "", code: "" };

interface StepUpDialogProps {
  factors: StepUpFactors;
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: (stepUp: StepUp) => Promise<boolean>;
}

export function StepUpDialog({ factors, trigger, title, description, confirmLabel, onConfirm }: StepUpDialogProps) {
  const { t, text } = useI18n();
  const [open, setOpen] = useState(false);
  const [stepUp, setStepUp] = useState<StepUp>(EMPTY);
  const [pending, startTransition] = useTransition();
  const needsCode = factors.mfa || factors.email_code;
  const incomplete = (factors.password && !stepUp.password) || (needsCode && !stepUp.code.trim());

  function handleOpenChange(next: boolean) {
    setStepUp(EMPTY);
    setOpen(next);
  }

  function handleSendCode() {
    startTransition(async () => {
      const result = await sendStepUpCodeAction();
      if (result.ok) toast.success(t("We emailed you a 6-digit code."));
      else toast.error(text(result.error ?? "Couldn't send the code."));
    });
  }

  function handleConfirm() {
    startTransition(async () => {
      if (await onConfirm(stepUp)) handleOpenChange(false);
    });
  }

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            {description}
            {factors.mfa && ` ${t("Enter the code from your authenticator app, or a recovery code.")}`}
            {factors.email_code && ` ${t("Ask for a 6-digit code, then enter it here. We email it to the address on your account.")}`}
            {!factors.password && !needsCode &&
              ` ${t("Your account has no password and no verified email address, so this works only within 10 minutes of signing in. If it is refused, sign out and sign in again.")}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {factors.password && (
          <Input
            aria-label={t("Current password")}
            autoComplete="current-password"
            disabled={pending}
            placeholder={t("Current password")}
            type="password"
            value={stepUp.password}
            onChange={(e) => setStepUp((s) => ({ ...s, password: e.target.value }))}
          />
        )}
        {factors.email_code && (
          <Button className="touch-target self-start" disabled={pending} type="button" variant="outline" onClick={handleSendCode}>
            {t("Email me a code")}
          </Button>
        )}
        {needsCode && (
          <Input
            aria-label={factors.mfa ? t("Two-factor code") : t("6-digit code")}
            autoComplete="one-time-code"
            disabled={pending}
            placeholder={factors.mfa ? t("Two-factor code") : t("6-digit code")}
            value={stepUp.code}
            onChange={(e) => setStepUp((s) => ({ ...s, code: e.target.value }))}
          />
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>{t("Cancel")}</AlertDialogCancel>
          <AlertDialogAction
            disabled={pending || incomplete}
            onClick={(e) => {
              e.preventDefault();
              handleConfirm();
            }}
          >
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
