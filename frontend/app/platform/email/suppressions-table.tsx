"use client";

import { useI18n } from "@/lib/i18n/context";
import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import { ReasonActionButton } from "@/components/shared/reason-action-button";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { suppressionReasonLabel, type EmailSuppression } from "@/lib/platform-email";
import { useInfinitePage } from "@/lib/use-infinite-page";
import { loadMoreSuppressionsAction, removeSuppressionAction } from "./actions";
import { EmailText } from "@/components/shared/email-text";

interface SuppressionsTableProps {
  page: Page<EmailSuppression>;
  query: string;
}

export function SuppressionsTable({ page, query }: SuppressionsTableProps) {
  const { t, text, formatDateTime } = useI18n();
  const { items, hasMore, loading, fetchNext } = useInfinitePage(page, (cursor) => loadMoreSuppressionsAction(query, cursor));

  return (
    <>
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
              <th className="pb-2 pe-6 font-medium">{t("Address")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Reason")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Scope")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Added")}</th>
              <th className="pb-2 font-medium"><span className="sr-only">{t("Actions")}</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr className="border-b border-border align-top last:border-0 hover:bg-muted/50" key={s.id}>
                <td className="min-w-0 py-3 pe-6 font-medium"><EmailText email={s.email} /></td>
                <td className="whitespace-nowrap py-3 pe-6">{text(suppressionReasonLabel(s.reason))}</td>
                <td className="whitespace-nowrap py-3 pe-6 text-muted-foreground">{s.org_name ?? t("All organizations")}</td>
                <td className="whitespace-nowrap py-3 pe-6 text-muted-foreground">{formatDateTime(s.created_at)}</td>
                <td className="py-3">
                  <ReasonActionButton
                    action={() => removeSuppressionAction(s.id)}
                    description={t("{email} will receive email again. Do this only if the {reason} was wrong.", { email: s.email, reason: suppressionReasonLabel(s.reason).toLowerCase() })}
                    destructive
                    label={t("Remove")}
                    successMessage={t("Suppression removed.")}
                    title={t("Remove this suppression?")}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
      <InfiniteSentinel hasMore={hasMore} loading={loading} onVisible={fetchNext} />
    </>
  );
}
