"use client";

import type { I18n } from "@/lib/i18n/translate";
import { useI18n } from "@/lib/i18n/context";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { formatMoney } from "@nayanjaiswal1/kit/lib/money";
import { ReasonActionButton } from "@/components/shared/reason-action-button";
import { PortalButton } from "@/components/subscriptions/portal-button";
import { cancelSubscriptionAction, changePlanAction, resumeSubscriptionAction, undoPlanChangeAction } from "@/lib/subscriptions/actions";
import type { PlanOffer, Subscription, SubscriptionAccount } from "@/lib/subscriptions/types";

const STATUS_LABEL: Record<Subscription["status"], string> = { trialing: "Free trial", active: "Active", past_due: "Payment failed" };

const priceOf = (o: PlanOffer, t: I18n["t"]) => {
  const price = formatMoney(o.amount_cents, o.currency);
  return o.interval === "year" ? t("{price} a year", { price }) : t("{price} a month", { price });
};
const nameOf = (o: PlanOffer, t: I18n["t"]) => (o.interval === "year" ? t("{name} yearly", { name: o.tier_name }) : t("{name} monthly", { name: o.tier_name }));

function statusText(s: Subscription, { t, formatDate }: Pick<I18n, "t" | "formatDate">): string {
  const end = s.period_end ? formatDate(s.period_end) : t("the end of this period");
  const price = priceOf(s, t);
  if (s.status === "past_due") return t("The last payment did not go through. You keep access until {date}.", { date: s.access_until ? formatDate(s.access_until) : end });
  if (s.cancel_at_period_end) return t("Your plan ends on {date}. You will not be charged again.", { date: end });
  if (s.status === "trialing") return t("Your trial ends on {date}. Then it is {price}.", { date: s.trial_end ? formatDate(s.trial_end) : end, price });
  return t("{price}. Renews on {date}.", { price, date: end });
}

export function SubscriptionPanel({ account, subscription: s }: { account: SubscriptionAccount; subscription: Subscription }) {
  const { t, text, formatDate } = useI18n();
  const end = s.period_end ? formatDate(s.period_end) : t("the end of this period");
  return (
    <section aria-label={t("Your subscription")} className="card-base flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="subsection-title">{s.tier_name}</h3>
        <Badge variant={s.status === "past_due" ? "destructive" : "default"}>{text(STATUS_LABEL[s.status])}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">{statusText(s, { t, formatDate })}</p>
      {s.pending && (
        <p className="text-sm text-muted-foreground">
          {t("Changes to {plan} at {price} on {end}.", { plan: nameOf(s.pending, t), price: priceOf(s.pending, t), end })}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {s.changes.map((c) => (
          <ReasonActionButton
            action={() => changePlanAction(account, c)}
            description={
              c.now
                ? t("You move to {plan} at {price} now. You are charged the difference for the rest of this period.", { plan: nameOf(c, t), price: priceOf(c, t) })
                : t("You keep {tier} until {end}, then move to {plan} at {price}.", { tier: s.tier_name, end, plan: nameOf(c, t), price: priceOf(c, t) })
            }
            key={`${c.tier_id}-${c.interval}`}
            label={t("Switch to {plan}", { plan: nameOf(c, t) })}
            successMessage={c.now ? t("Your plan is changing.") : t("Your plan will change at renewal.")}
            title={t("Switch to {plan}?", { plan: nameOf(c, t) })}
          />
        ))}
        {s.pending && (
          <ReasonActionButton action={() => undoPlanChangeAction(account)} description={t("You stay on {tier}.", { tier: s.tier_name })} label={t("Keep this plan")} successMessage={t("The change was cancelled.")} title={t("Cancel the plan change?")} />
        )}
        {s.can_manage && <PortalButton account={account} />}
        {s.can_resume && (
          <ReasonActionButton action={() => resumeSubscriptionAction(account)} description={t("Your plan renews on {end} at {price}.", { end, price: priceOf(s, t) })} label={t("Resume")} successMessage={t("Your plan will renew.")} title={t("Resume your plan?")} />
        )}
        {!s.cancel_at_period_end && s.status !== "past_due" && (
          <ReasonActionButton action={() => cancelSubscriptionAction(account, false)} description={t("You keep {tier} until {end}. Nothing is deleted.", { tier: s.tier_name, end })} label={t("Cancel plan")} successMessage={t("Your plan is cancelled.")} title={t("Cancel your plan?")} />
        )}
        <ReasonActionButton
          action={() => cancelSubscriptionAction(account, true)}
          description={t("You lose the paid features right away. The time you already paid for is not refunded automatically. Your work is not deleted.")}
          destructive
          label={t("End now")}
          successMessage={t("Your plan has ended.")}
          title={t("End your plan now?")}
        />
      </div>
    </section>
  );
}
