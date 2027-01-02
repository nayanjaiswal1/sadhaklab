"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { removeGroupMemberAction } from "../actions";
import { useActionTransition } from "@/lib/use-action-transition";

interface RemoveMemberButtonProps {
  slug: string;
  userId: string;
  name: string;
}

export function RemoveMemberButton({ slug, userId, name }: RemoveMemberButtonProps) {
  const { t, text } = useI18n();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useActionTransition();

  function remove() {
    startTransition(async () => {
      const result = await removeGroupMemberAction(slug, userId);
      if (result.ok) toast.success(t("{name} left the group.", { name }));
      else toast.error(text(result.error ?? "Couldn't remove this person."));
      setOpen(false);
    });
  }

  return (
    <>
      <Button className="shrink-0" size="sm" variant="ghost" onClick={() => setOpen(true)}>
        {t("Remove")}
      </Button>
      <ConfirmDialog
        destructive
        confirmLabel={t("Remove")}
        description={t("They lose access to the features in this group's preview. Their data is kept.")}
        open={open}
        pending={isPending}
        title={t("Remove {name} from the group?", { name })}
        onConfirm={remove}
        onOpenChange={setOpen}
      />
    </>
  );
}
