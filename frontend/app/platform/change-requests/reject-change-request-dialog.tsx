"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@nayanjaiswal1/kit/ui/dialog";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { Textarea } from "@nayanjaiswal1/kit/ui/textarea";
import { REJECT_NOTE_MAX, summarizeChangeRequest, type ChangeRequest } from "@/lib/change-requests";
import { rejectChangeRequestAction } from "./actions";

interface RejectChangeRequestDialogProps {
  request: ChangeRequest;
  disabled: boolean;
  onRejected: () => void;
}

export function RejectChangeRequestDialog({ request, disabled, onRejected }: RejectChangeRequestDialogProps) {
  const { t, text } = useI18n();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [isPending, startTransition] = useTransition();

  function reject() {
    startTransition(async () => {
      const result = await rejectChangeRequestAction(request.id, note);
      if (!result.ok) {
        toast.error(text(result.error ?? "Couldn't reject this request."));
        return;
      }
      toast.success(t("Request rejected."));
      setOpen(false);
      onRejected();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button disabled={disabled} size="sm" variant="ghost">
          {t("Reject")}
        </Button>
      </DialogTrigger>
      <DialogContent className="modal-responsive">
        <DialogHeader>
          <DialogTitle>{t("Reject request")}</DialogTitle>
          <DialogDescription>
            {t("{request} for {org}. The organization sees your note.", { request: summarizeChangeRequest(request), org: request.org_name })}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor={`reject-note-${request.id}`}>{t("Reason")}</Label>
          <Textarea
            id={`reject-note-${request.id}`}
            maxLength={REJECT_NOTE_MAX}
            placeholder={t("Explain what needs to change…")}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            {note.length}/{REJECT_NOTE_MAX}
          </p>
        </div>
        <DialogFooter>
          <Button disabled={isPending} variant="ghost" onClick={() => setOpen(false)}>
            {t("Keep pending")}
          </Button>
          <Button disabled={isPending || !note.trim()} variant="destructive" onClick={reject}>
            {isPending ? t("Rejecting…") : t("Reject request")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
