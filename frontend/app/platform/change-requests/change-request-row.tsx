"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { summarizeChangeRequest, type ChangeRequest } from "@/lib/change-requests";
import { approveChangeRequestAction } from "./actions";
import { RejectChangeRequestDialog } from "./reject-change-request-dialog";

interface ChangeRequestRowProps {
  request: ChangeRequest;
}

export function ChangeRequestRow({ request }: ChangeRequestRowProps) {
  const { rich, t, text, formatRelative } = useI18n();
  const [isPending, startTransition] = useTransition();
  const [decided, setDecided] = useState(false);

  function approve() {
    setDecided(true);
    startTransition(async () => {
      const result = await approveChangeRequestAction(request.id);
      if (result.ok) {
        toast.success(t("Approved for {org}.", { org: request.org_name }));
        return;
      }
      setDecided(false);
      toast.error(text(result.error ?? "Couldn't approve this request."));
    });
  }

  if (decided) return null;

  return (
    <div className="card-base flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="font-medium text-foreground">{summarizeChangeRequest(request)}</p>
        <p className="text-sm text-muted-foreground">
          {rich("{span} · requested by {name}", { span: <span key="span" className="break-words">{request.org_name}</span>, name: request.requested_by.name })}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">{formatRelative(request.created_at)}</p>
      </div>
      <div className="flex shrink-0 gap-2">
        <RejectChangeRequestDialog disabled={isPending} request={request} onRejected={() => setDecided(true)} />
        <Button disabled={isPending} size="sm" onClick={approve}>
          {t("Approve")}
        </Button>
      </div>
    </div>
  );
}
