"use client";

import { useI18n } from "@/lib/i18n/context";
import { ConfirmActionButton } from "@/components/shared/confirm-action-button";
import type { JobStatus } from "@/lib/jobs/types";
import type { ActionResult } from "@/lib/server/api";

interface JobActionsProps {
  handler: string;
  status: JobStatus;
  onCancel: () => Promise<ActionResult>;
  onRetry: () => Promise<ActionResult>;
}

export function JobActions({ handler, status, onCancel, onRetry }: JobActionsProps) {
  const { t } = useI18n();
  if (status === "failed" || status === "dead") {
    return (
      <ConfirmActionButton
        action={onRetry}
        ariaLabel={t("Retry job {handler}", { handler })}
        description={t("{handler} goes back in the queue and runs again. Anything it already did may happen a second time.", { handler })}
        label={t("Retry")}
        successMessage={t("Job queued to run again.")}
        title={t("Retry this job?")}
      />
    );
  }
  if (status === "pending" || status === "queued") {
    return (
      <ConfirmActionButton
        destructive
        action={onCancel}
        ariaLabel={t("Cancel job {handler}", { handler })}
        cancelLabel={t("Keep it")}
        confirmLabel={t("Cancel job")}
        description={t("{handler} will not run. This can't be undone.", { handler })}
        label={t("Cancel")}
        successMessage={t("Job cancelled.")}
        title={t("Cancel this job?")}
      />
    );
  }
  return null;
}
