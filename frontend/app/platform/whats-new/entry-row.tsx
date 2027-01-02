"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { toast } from "sonner";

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
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { LocalTime } from "@/components/shared/local-time";
import type { WhatsNewEntry } from "@/lib/whats-new";
import { deleteWhatsNewEntryAction } from "./actions";
import { EntryFormDialog } from "./entry-form-dialog";


interface EntryRowProps {
  entry: WhatsNewEntry;
}

export function EntryRow({ entry }: EntryRowProps) {
  const { t, text } = useI18n();
  const [pending, setPending] = useState(false);

  async function confirmDelete() {
    setPending(true);
    const result = await deleteWhatsNewEntryAction(entry.id);
    if (!result.ok) {
      toast.error(text(result.error ?? "Couldn't delete this entry."));
      setPending(false);
      return;
    }
    toast.success(t("Entry deleted."));
  }

  return (
    <div className="card-base flex items-start justify-between gap-4 p-4">
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-medium text-foreground">{entry.title}</p>
          {!entry.published && <Badge variant="outline">{t("Draft")}</Badge>}
        </div>
        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{entry.description}</p>
        <p className="mt-2 text-xs text-muted-foreground"><LocalTime dateOnly iso={entry.published_at} /></p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <EntryFormDialog entry={entry} />
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button className="text-destructive hover:text-destructive" size="sm" variant="ghost">
              {t("Delete")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="modal-responsive">
            <AlertDialogHeader>
              <AlertDialogTitle>{t("Delete \"{title}\"?", { title: entry.title })}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("This removes it from everyone's What's new list right away. This can't be undone.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={pending}>{t("Cancel")}</AlertDialogCancel>
              <AlertDialogAction disabled={pending} onClick={confirmDelete}>
                {pending ? t("Deleting…") : t("Delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
