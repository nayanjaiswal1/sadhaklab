"use client";

import { useI18n } from "@/lib/i18n/context";
import { formatMoney } from "@nayanjaiswal1/kit/lib/money";
import { monthlyCents, offerFor, yearlySavingPercent } from "@/lib/subscriptions/plans";
import type { PlanOffer } from "@/lib/subscriptions/types";
import { usePlanInterval } from "@/lib/subscriptions/use-plan-interval";

export function PlanPrice({ offers }: { offers: PlanOffer[] }) {
  const { t } = useI18n();
  const [interval] = usePlanInterval();
  const offer = offerFor(offers, interval);
  if (!offer) return null;
  const saving = yearlySavingPercent(offers);
  const yearly = offer.interval === "year";
  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-baseline gap-1.5">
        <span className="text-xl font-semibold tabular-nums">{formatMoney(monthlyCents(offer), offer.currency)}</span>
        <span className="text-sm text-muted-foreground">{t("/month")}</span>
      </p>
      <p className="text-sm text-muted-foreground">
        {yearly ? t("{amountCents} billed yearly", { amountCents: formatMoney(offer.amount_cents, offer.currency) }) : t("Billed monthly")}
        {yearly && saving > 0 && `, ${t("{saving}% less", { saving })}`}
        {offer.trial_days > 0 && ` · ${t("{days}-day free trial", { days: offer.trial_days })}`}
      </p>
    </div>
  );
}
