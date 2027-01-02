"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nayanjaiswal1/kit/ui/select";
import { ORG_TYPE_OPTIONS } from "@/lib/constants";
import { updateOrgTypeAction } from "@/app/(app)/org/settings/actions";

interface OrgTypeCardProps {
  orgId: string;
  orgType: string | null;
}

export function OrgTypeCard({ orgId, orgType }: OrgTypeCardProps) {
  const { t, text } = useI18n();
  const [value, setValue] = useState(orgType ?? "");
  const [isPending, startTransition] = useTransition();

  const onSave = () => {
    if (!value) return;
    startTransition(async () => {
      const res = await updateOrgTypeAction(orgId, value);
      if (res.error) {
        toast.error(text(res.error));
        return;
      }
      toast.success(t("Organization type saved."));
    });
  };

  return (
    <div className="card-base">
      <h3 className="subsection-title">{t("Organization type")}</h3>
      <p className="text-sm text-muted-foreground mt-0.5 mb-4">
        {t("Changes the wording across the app, e.g. \"Teacher\" and \"Class\" for a school, \"Trainer\" and \"Team\" for a company.")}
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="org-type">{t("Type")}</Label>
          <Select value={value || undefined} onValueChange={setValue}>
            <SelectTrigger aria-label={t("Select organization type")} className="w-full sm:w-64" id="org-type">
              <SelectValue placeholder={t("Select a type…")} />
            </SelectTrigger>
            <SelectContent>
              {ORG_TYPE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {text(opt.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button disabled={isPending || !value || value === orgType} type="button" onClick={onSave}>
          {isPending ? t("Saving…") : t("Save")}
        </Button>
      </div>
    </div>
  );
}
