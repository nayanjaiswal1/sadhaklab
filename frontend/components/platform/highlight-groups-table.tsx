import { getI18n } from "@/lib/server/i18n";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { humanizeKey } from "@/lib/humanize";
import { getHighlightGroups } from "@/lib/server/highlights";

interface HighlightGroupsTableProps {
  by: "source_type" | "model_used";
  keyLabel: string;
}

export async function HighlightGroupsTable({ by, keyLabel }: HighlightGroupsTableProps) {
  const { t, text } = await getI18n();
  const groups = await getHighlightGroups(by);
  if (groups.length === 0) {
    return (
      <div className="empty-state py-16">
        <p className="text-muted-foreground">{t("No highlight explanations served yet.")}</p>
      </div>
    );
  }
  return (
    <ResponsiveTable className="mt-8">
      <table className="w-full text-sm">
        <thead>
          <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
            <th className="pb-2 pe-6 font-medium">{keyLabel}</th>
            <th className="pb-2 pe-6 text-end font-medium">{t("Saved explanations")}</th>
            <th className="pb-2 pe-6 text-end font-medium">{t("Times served")}</th>
            <th className="pb-2 font-medium">{t("Most-served example")}</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <tr className="border-b border-border last:border-0 hover:bg-muted/30" key={g.key}>
              <td className="whitespace-nowrap py-3 pe-6 font-medium">{by === "source_type" ? text(humanizeKey(g.key)) : g.key}</td>
              <td className="py-3 pe-6 text-end tabular-nums text-muted-foreground">{g.entry_count}</td>
              <td className="py-3 pe-6 text-end font-medium tabular-nums">{g.total_served}</td>
              <td className="max-w-md py-3">
                <span className="line-clamp-2 text-muted-foreground">{g.top_text}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </ResponsiveTable>
  );
}
