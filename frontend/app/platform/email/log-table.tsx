"use client";

import { useI18n } from "@/lib/i18n/context";
import { InfiniteSentinel } from "@nayanjaiswal1/kit/ui/infinite-sentinel";
import { ReasonActionButton } from "@/components/shared/reason-action-button";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import type { Page } from "@nayanjaiswal1/kit/lib/pagination";
import { emailCategoryLabel, emailStatusLabel, emailStatusVariant, type PlatformEmail } from "@/lib/platform-email";
import { useInfinitePage } from "@/lib/use-infinite-page";
import { loadMoreEmailLogAction, resendEmailAction } from "./actions";
import { EmailText } from "@/components/shared/email-text";

interface LogTableProps {
  page: Page<PlatformEmail>;
  query: string;
}

export function LogTable({ page, query }: LogTableProps) {
  const { t, text, formatDateTime } = useI18n();
  const { items, hasMore, loading, fetchNext } = useInfinitePage(page, (cursor) => loadMoreEmailLogAction(query, cursor));

  return (
    <>
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
              <th className="pb-2 pe-6 font-medium">{t("Recipient")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Email")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Org")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Queued")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Status")}</th>
              <th className="pb-2 font-medium"><span className="sr-only">{t("Actions")}</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((e) => (
              <tr className="border-b border-border align-top last:border-0 hover:bg-muted/50" key={e.id}>
                <td className="min-w-0 py-3 pe-6 font-medium"><EmailText email={e.to_email} /></td>
                <td className="min-w-0 py-3 pe-6">
                  <p>{e.subject || e.template_key}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{text(emailCategoryLabel(e.category))}</p>
                  {e.error && <p className="mt-1 break-words text-xs text-destructive">{text(e.error)}</p>}
                </td>
                <td className="whitespace-nowrap py-3 pe-6 text-muted-foreground">{e.org_name ?? "-"}</td>
                <td className="whitespace-nowrap py-3 pe-6 text-muted-foreground">{formatDateTime(e.created_at)}</td>
                <td className="py-3 pe-6"><Badge variant={emailStatusVariant(e.status)}>{text(emailStatusLabel(e.status))}</Badge></td>
                <td className="py-3">
                  {e.resendable && (
                    <ReasonActionButton
                      action={() => resendEmailAction(e.id)}
                      description={t("Queue the email to {toEmail} again. It goes through the same checks, including the suppression list.", { toEmail: e.to_email })}
                      label={t("Resend")}
                      successMessage={t("Email queued to send again.")}
                      title={t("Resend this email?")}
                    />
                  )}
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
