"use client";

import { useI18n } from "@/lib/i18n/context";
import { parseAsString, useQueryState } from "nuqs";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nayanjaiswal1/kit/ui/dialog";
import type { PlanLimit } from "@/lib/server/entitlements";
import { PlanLimitRow } from "./plan-limit-row";

interface EditPlanLimitsDialogProps {
  tierId: string;
  tierName: string;
  limits: PlanLimit[];
}

export function EditPlanLimitsDialog({ tierId, tierName, limits }: EditPlanLimitsDialogProps) {
  const { t } = useI18n();
  const [openId, setOpenId] = useQueryState("edit-limits", parseAsString);
  const isOpen = openId === tierId;

  return (
    <Dialog open={isOpen} onOpenChange={(next) => void setOpenId(next ? tierId : null)}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          {t("Limits")}
        </Button>
      </DialogTrigger>
      <DialogContent className="modal-responsive">
        <DialogHeader>
          <DialogTitle>{t("{tierName} limits", { tierName })}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col">
          {limits.map((limit) => (
            <PlanLimitRow key={limit.feature_key} limit={limit} tierId={tierId} />
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
