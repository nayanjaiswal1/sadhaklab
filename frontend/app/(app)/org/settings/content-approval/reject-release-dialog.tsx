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
import { APPROVAL_COMMENT_MAX } from "@/lib/content-approval";
import { rejectReleaseAction } from "@/app/(app)/org/settings/content-approval/actions";

interface RejectReleaseDialogProps {
  releaseId: string;
  summary: string;
  disabled: boolean;
  onRejected: () => void;
}

export function RejectReleaseDialog({ releaseId, summary, disabled, onRejected }: RejectReleaseDialogProps) {
  const { t, text } = useI18n();
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState("");
  const [isPending, startTransition] = useTransition();

  function reject() {
    startTransition(async () => {
      const result = await rejectReleaseAction(releaseId, comment.trim());
      if (!result.ok) {
        toast.error(text(result.error ?? "Couldn't reject this release."));
        return;
      }
      toast.success(t("Release rejected."));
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
          <DialogTitle>{t("Reject release")}</DialogTitle>
          <DialogDescription>{t("{summary}. The submitter sees your comment.", { summary })}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor={`reject-comment-${releaseId}`}>{t("Reason")}</Label>
          <Textarea
            id={`reject-comment-${releaseId}`}
            maxLength={APPROVAL_COMMENT_MAX}
            placeholder={t("Explain what needs to change…")}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            {comment.length}/{APPROVAL_COMMENT_MAX}
          </p>
        </div>
        <DialogFooter>
          <Button disabled={isPending} variant="ghost" onClick={() => setOpen(false)}>
            {t("Keep pending")}
          </Button>
          <Button disabled={isPending || !comment.trim()} variant="destructive" onClick={reject}>
            {isPending ? t("Rejecting…") : t("Reject release")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
