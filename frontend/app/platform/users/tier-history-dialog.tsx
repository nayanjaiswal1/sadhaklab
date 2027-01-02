"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { History } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@nayanjaiswal1/kit/ui/dialog";
import type { TierChange } from "@/lib/platform-users";
import { getUserTierHistoryAction } from "./actions";

interface TierHistoryDialogProps {
  userId: string;
  userName: string;
}

export function TierHistoryDialog({ userId, userName }: TierHistoryDialogProps) {
  const { t, text, formatDateTime } = useI18n();
  const [items, setItems] = useState<TierChange[] | null>(null);
  const [isPending, startTransition] = useTransition();

  const load = () =>
    startTransition(async () => {
      const res = await getUserTierHistoryAction(userId);
      if (res.error || !res.data) {
        toast.error(text(res.error ?? "Could not load history."));
        return;
      }
      setItems(res.data.items);
    });

  return (
    <>
      <Button disabled={isPending} onClick={load} size="sm" variant="ghost">
        <History aria-hidden className="size-4" />
        {t("History")}
      </Button>
      <Dialog open={items !== null} onOpenChange={(open) => !open && setItems(null)}>
        <DialogContent className="modal-responsive">
          <DialogHeader>
            <DialogTitle>{t("Plan history: {userName}", { userName })}</DialogTitle>
          </DialogHeader>
          {items?.length === 0 && <p className="text-sm text-muted-foreground">{t("No plan changes yet.")}</p>}
          <ul className="list-stack">
            {items?.map((c) => (
              <li className="card-base p-4 text-sm" key={`${c.changed_at}-${c.new_tier_id}`}>
                <p className="font-medium">
                  {c.old_tier_name} → {c.new_tier_name}
                </p>
                <p className="text-muted-foreground">
                  {c.changed_by_name} · {formatDateTime(c.changed_at)}
                </p>
                {c.reason && <p className="mt-1 break-words">{c.reason}</p>}
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
