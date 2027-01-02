"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import type { AccessRequest } from "@/lib/access-requests";
import { reviewAccessRequestAction } from "./actions";
import { LocalTime } from "@/components/shared/local-time";
import { EmailText } from "@/components/shared/email-text";


interface RequestRowProps {
  request: AccessRequest;
  canApprove: boolean;
}

export function RequestRow({ request, canApprove }: RequestRowProps) {
  const { rich, t, text } = useI18n();
  const [isPending, startTransition] = useTransition();

  function review(decision: "approve" | "decline") {
    startTransition(async () => {
      const result = await reviewAccessRequestAction(request.id, decision);
      if (!result.ok) {
        toast.error(text(result.error ?? "Couldn't update this request."));
        return;
      }
      toast.success(decision === "approve" ? t("Invite on its way to {email}.", { email: request.email }) : t("Request declined."));
    });
  }

  return (
    <div className="card-base flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium text-foreground">{request.name}</p>
        <p className="text-sm text-muted-foreground"><EmailText email={request.email} /></p>
        {request.reason && <p className="mt-2 whitespace-pre-line text-sm text-foreground">{request.reason}</p>}
        <p className="mt-2 text-xs text-muted-foreground">{rich("Requested {created}", { created: <LocalTime key="created" dateOnly iso={request.created_at} /> })}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button disabled={isPending} onClick={() => review("decline")} size="sm" variant="ghost">
          {t("Decline")}
        </Button>
        {canApprove && (
          <Button disabled={isPending} onClick={() => review("approve")} size="sm">
            {t("Approve and invite")}
          </Button>
        )}
      </div>
    </div>
  );
}
