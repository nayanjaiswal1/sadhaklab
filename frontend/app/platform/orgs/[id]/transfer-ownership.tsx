"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select";
import { LabeledField } from "@/components/shared/labeled-field";
import { transferOrgOwnershipAction } from "./actions";

interface TransferOwnershipProps {
  orgId: string;
  orgName: string;
  candidates: { value: string; label: string }[];
}

export function TransferOwnership({ orgId, orgName, candidates }: TransferOwnershipProps) {
  const { t, text } = useI18n();
  const [userId, setUserId] = useState("");
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const chosen = candidates.find((c) => c.value === userId);

  const confirm = () =>
    startTransition(async () => {
      const result = await transferOrgOwnershipAction(orgId, userId);
      if (result.error) toast.error(text(result.error));
      else {
        toast.success(t("Ownership transferred."));
        setUserId("");
      }
      setOpen(false);
    });

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <LabeledField className="w-full sm:w-72" htmlFor="new-owner" label={t("New owner")}>
      <Select onValueChange={setUserId} value={userId}>
        <SelectTrigger className="w-full" id="new-owner">
          <SelectValue placeholder={t("Choose a member")} />
        </SelectTrigger>
        <SelectContent>
          {candidates.map((c) => (
            <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      </LabeledField>
      <Button disabled={!chosen} onClick={() => setOpen(true)} variant="outline">
        {t("Transfer ownership")}
      </Button>
      <ConfirmDialog
        confirmLabel={t("Transfer")}
        description={t("{name} becomes the owner of {org}. The current owners become admins.", { name: chosen?.label ?? "", org: orgName })}
        onConfirm={confirm}
        onOpenChange={setOpen}
        open={open}
        pending={isPending}
        title={t("Transfer ownership?")}
      />
    </div>
  );
}
