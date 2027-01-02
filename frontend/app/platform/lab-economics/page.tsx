import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";

import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { formatMoney } from "@nayanjaiswal1/kit/lib/money";
import { getLabEconomics } from "@/lib/server/lab-economics";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Lab economics") };
}

const rupees = (paise: number) => formatMoney(paise, "INR", "en-IN");
const seconds = (n: number) => `${n.toFixed(n < 10 ? 1 : 0)}s`;

interface Figure {
  label: string;
  value: string;
  note?: string;
  alert?: boolean;
}

async function FigureGroup({ title, figures }: { title: string; figures: Figure[] }) {
  const { text } = await getI18n();
  return (
    <section>
      <h2 className="section-title">{title}</h2>
      <dl className="mt-2 divide-y divide-border border-y border-border">
        {figures.map((f) => (
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3" key={f.label}>
            <dt className="text-sm text-muted-foreground">{text(f.label)}</dt>
            <dd className="text-end text-sm">
              <span className={cn("font-semibold tabular-nums", f.alert && "text-destructive")}>{f.value}</span>
              {f.note && <span className="ms-2 text-muted-foreground">{f.note}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function PlatformLabEconomicsPage() {
  const { t, formatNumber } = await getI18n();
  const e = await getLabEconomics();
  const costDeclared = e.host_monthly_cost_paise > 0;
  const started = e.start_latency_p95_seconds > 0;

  return (
    <div className="page-container">
      <PageHeader
        description={t("What hosted labs cost and how well they run, last {windowDays} days, all organizations.", { windowDays: e.window_days })}
        title={t("Lab economics")}
      />

      <div className="mt-6 card-base">
        {costDeclared ? (
          <>
            <p className="text-sm text-muted-foreground">{t("Cost per lab-hour")}</p>
            <p className="text-3xl font-semibold tabular-nums">{rupees(e.cost_per_lab_hour_paise)}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("{costPerActiveLearnerPaise} per person who used a lab. Host cost {hostMonthlyCostPaise} a month.", { costPerActiveLearnerPaise: rupees(e.cost_per_active_learner_paise), hostMonthlyCostPaise: rupees(e.host_monthly_cost_paise) })}
            </p>
          </>
        ) : (
          <>
            <p className="font-medium">{t("Host cost is not set")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("Set the monthly host cost in the server settings to see the cost per lab-hour and per person.")}</p>
          </>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-2">
        <FigureGroup
          title={t("Usage")}
          figures={[
            { label: t("Lab-hours used"), value: e.lab_hours.toFixed(1) },
            { label: t("People who used a lab"), value: formatNumber(e.active_learners) },
            { label: t("AI tokens per person"), value: formatNumber(e.ai_tokens_per_learner), note: t("{aiTokens} in total", { aiTokens: formatNumber(e.ai_tokens) }) },
            { label: t("Running now"), value: formatNumber(e.running_now) },
            {
              label: t("Most at the same time"),
              value: formatNumber(e.peak_concurrent_sessions),
              note: e.free_pool_max ? t("free plan limit {freePoolMax}", { freePoolMax: formatNumber(e.free_pool_max) }) : t("no free plan limit"),
            },
          ]}
        />
        <FigureGroup
          title={t("Speed and problems")}
          figures={[
            { label: t("Lab start time, slowest 5%"), value: started ? seconds(e.start_latency_p95_seconds) : t("No data yet") },
            {
              label: t("Queue wait, slowest 5%"),
              value: e.queue_wait_p95_seconds > 0 ? seconds(e.queue_wait_p95_seconds) : started ? t("No wait") : t("No data yet"),
            },
            { label: t("Starts turned away"), value: formatNumber(e.queue_rejections), alert: e.queue_rejections > 0 },
            { label: t("Stopped for abuse"), value: formatNumber(e.abuse_kills), alert: e.abuse_kills > 0 },
          ]}
        />
      </div>
    </div>
  );
}
