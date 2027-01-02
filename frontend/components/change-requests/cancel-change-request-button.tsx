"use client";

import { useI18n } from "@/lib/i18n/context";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { cancelChangeRequestAction } from "@/app/(app)/org/settings/change-requests-actions";
import { useActionTransition } from "@/lib/use-action-transition";

interface CancelChangeRequestButtonProps {
  orgId: string;
  requestId: string;
}

export function CancelChangeRequestButton({ orgId, requestId }: CancelChangeRequestButtonProps) {
  const { t, text } = useI18n();
  const [isPending, startTransition] = useActionTransition();

  function cancel() {
    startTransition(async () => {
      const result = await cancelChangeRequestAction(orgId, requestId);
      if (result.ok) toast.success(t("Request cancelled."));
      else toast.error(text(result.error ?? "Couldn't cancel this request."));
    });
  }

  return (
    <Button disabled={isPending} size="sm" type="button" variant="ghost" onClick={cancel}>
      {isPending ? t("Cancelling…") : t("Cancel request")}
    </Button>
  );
}
