import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import { getHighlightAnalytics } from "@/lib/server/highlights";
import { humanizeKey } from "@/lib/humanize";
import { LocalTime } from "@/components/shared/local-time";
import { HighlightsTabs } from "@/components/platform/highlights-tabs";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t("Confusing content · Platform") };
}


export default async function PlatformHighlightsPage() {
  const { t, text } = await getI18n();
  const entries = await getHighlightAnalytics();

  return (
    <div className="page-container">
      <PageHeader title={t("Confusing content")} description={t("The 100 passages people ask AI to explain most often, across all organizations.")} />

      <HighlightsTabs />

      {entries.length === 0 ? (
        <div className="empty-state py-16">
          <p className="text-muted-foreground">{t("No highlight explanations served yet.")}</p>
        </div>
      ) : (
        <ResponsiveTable className="mt-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                <th className="pb-2 pe-6 font-medium">{t("Selected text")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Source")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Served")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Model")}</th>
                <th className="pb-2 font-medium">{t("Last served")}</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry) => (
                <tr className="whitespace-nowrap border-b border-border last:border-0 hover:bg-muted/30 transition-colors" key={entry.text_hash}>
                  <td className="whitespace-normal py-3 pe-6 max-w-md">
                    <span className="line-clamp-2">{entry.selected_text}</span>
                  </td>
                  <td className="py-3 pe-4 text-muted-foreground">{text(humanizeKey(entry.source_type))}</td>
                  <td className="py-3 pe-4 text-foreground font-medium">{entry.serve_count}</td>
                  <td className="py-3 pe-4 text-muted-foreground font-mono text-xs">{entry.model_used}</td>
                  <td className="py-3 text-muted-foreground"><LocalTime iso={entry.last_served_at} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </ResponsiveTable>
      )}
    </div>
  );
}
