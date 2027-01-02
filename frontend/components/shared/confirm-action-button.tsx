"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import type { ActionResult } from "@/lib/server/api";

interface ConfirmActionButtonProps {
  label: string;
  ariaLabel?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  title: string;
  description: string;
  successMessage: string;
  action: () => Promise<ActionResult>;
  destructive?: boolean;
  size?: "sm" | "default";
}

export function ConfirmActionButton({
  label,
  ariaLabel,
  confirmLabel = label,
  cancelLabel,
  title,
  description,
  successMessage,
  action,
  destructive = false,
  size = "sm",
}: ConfirmActionButtonProps) {
  const { text } = useI18n();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const confirm = () =>
    startTransition(async () => {
      const result = await action();
      if (result.error) toast.error(text(result.error));
      else toast.success(successMessage);
      setOpen(false);
    });

  return (
    <>
      <Button
        aria-label={ariaLabel}
        className={destructive ? "text-destructive hover:text-destructive" : undefined}
        size={size}
        variant="outline"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <ConfirmDialog
        cancelLabel={cancelLabel}
        confirmLabel={confirmLabel}
        description={description}
        destructive={destructive}
        onConfirm={confirm}
        onOpenChange={setOpen}
        open={open}
        pending={isPending}
        title={title}
      />
    </>
  );
}
