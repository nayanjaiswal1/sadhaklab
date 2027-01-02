import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { getExperiments } from "@/lib/experiments";
import { ExperimentToggle } from "./experiment-toggle";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Experiments · Platform") };
}

const STATUS_LABELS = { not_started: "Not started", running: "Running", stopped: "Stopped" } as const;

export default async function ExperimentsPage() {
  const { t, text } = await getI18n();
  const experiments = await getExperiments();
  return (
    <div className="page-container">
      <PageHeader description={t("Each person always sees the same version. Results count people who enrolled in a course after they saw it.")} title={t("Experiments")} />
      {experiments.length === 0 && (
        <div className="empty-state mt-6">
          <p className="font-medium">{t("No experiments yet")}</p>
          <p className="text-sm text-muted-foreground">{t("Experiments are added in code and appear here once they ship.")}</p>
        </div>
      )}
      <ul className="list-stack mt-6">
        {experiments.map((e) => (
          <li className="card-base flex flex-col gap-4" key={e.key}>
            <div className="flex-between gap-4">
              <div>
                <h2 className="subsection-title">{e.name}</h2>
                <p className="text-sm text-muted-foreground">{e.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="secondary">{text(STATUS_LABELS[e.status])}</Badge>
                <ExperimentToggle experimentKey={e.key} running={e.status === "running"} />
              </div>
            </div>
            <table className="w-full text-sm tabular-nums">
              <thead>
                <tr className="border-b border-border text-start">
                  <th className="py-2" scope="col">{t("Version")}</th>
                  <th className="py-2 text-end" scope="col">{t("People")}</th>
                  <th className="py-2 text-end" scope="col">{t("Enrolled")}</th>
                  <th className="py-2 text-end" scope="col">{t("Rate")}</th>
                </tr>
              </thead>
              <tbody>
                {e.results.map((r) => (
                  <tr key={r.variant}>
                    <th className="py-2 text-start font-normal" scope="row">{r.variant}</th>
                    <td className="py-2 text-end">{r.users}</td>
                    <td className="py-2 text-end">{r.converted}</td>
                    <td className="py-2 text-end">{r.users > 0 ? `${((r.converted / r.users) * 100).toFixed(1)}%` : "0%"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        ))}
      </ul>
    </div>
  );
}
