"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { replayEventAction } from "./actions";

interface ReplayButtonProps {
  eventId: string;
  purchaseId?: string;
}

export function ReplayButton({ eventId, purchaseId }: ReplayButtonProps) {
  const { t, text } = useI18n();
  const [pending, startTransition] = useTransition();
  const replay = () =>
    startTransition(async () => {
      const result = await replayEventAction(eventId, purchaseId);
      if (result.error) toast.error(text(result.error));
      else if (result.data?.error) toast.error(t("Replayed, but it still fails: {error}", { error: result.data.error }));
      else toast.success(t("Event replayed and applied."));
    });
  return (
    <Button disabled={pending} onClick={replay} size="sm" variant="outline">
      {pending ? t("Replaying…") : t("Replay")}
    </Button>
  );
}
