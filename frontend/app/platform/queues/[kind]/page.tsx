import { getI18n } from "@/lib/server/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import ROUTES from "@/lib/routes";
import { getPlatformQueue, PLATFORM_QUEUE_KINDS, type PlatformQueueKind } from "@/lib/server/platform-overview";

export const dynamic = "force-dynamic";

const QUEUE_COPY: Record<PlatformQueueKind, { title: string; description: string; titleHeader: string; detailHeader: string; href: string }> = {
  tickets: {
    title: "Open support tickets",
    description: "Support tickets still open or in progress, across every org. Each org's support staff answer them in that org's ticket inbox.",
    titleHeader: "Subject",
    detailHeader: "Category",
    href: ROUTES.PLATFORM_QUEUE_TICKETS,
  },
  reports: {
    title: "Open content reports",
    description: "Content reports pending or in review, across every org. Each org's moderators resolve them in that org's content reports.",
    titleHeader: "Content",
    detailHeader: "Reason",
    href: ROUTES.PLATFORM_QUEUE_REPORTS,
  },
};

const isKind = (k: string): k is PlatformQueueKind => (PLATFORM_QUEUE_KINDS as readonly string[]).includes(k);

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  const { text } = await getI18n();
  const { kind } = await params;
  return { title: text(isKind(kind) ? QUEUE_COPY[kind].title : "Queue") };
}

export default async function PlatformQueuePage({
  params,
  searchParams,
}: {
  params: Promise<{ kind: string }>;
  searchParams: Promise<{ cursor?: string }>;
}) {
  const { t, formatDateTime, text } = await getI18n();
  const [{ kind }, { cursor }] = await Promise.all([params, searchParams]);
  if (!isKind(kind)) notFound();
  const copy = QUEUE_COPY[kind];
  const page = await getPlatformQueue(kind, cursor);

  return (
    <div className="page-container">
      <Breadcrumb items={[{ label: t("Overview"), href: ROUTES.PLATFORM_HOME }, { label: text(copy.title) }]} />
      <PageHeader description={text(copy.description)} title={text(copy.title)} />

      {page.items.length === 0 ? (
        <p className="empty-state mt-6">{t("Nothing is waiting.")}</p>
      ) : (
        <ResponsiveTable className="mt-6">
          <table className="w-full text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
                <th className="pb-2 pe-4 font-medium">{t("Org")}</th>
                <th className="pb-2 pe-4 font-medium">{copy.titleHeader}</th>
                <th className="pb-2 pe-4 font-medium">{text(copy.detailHeader)}</th>
                <th className="pb-2 pe-4 font-medium">{t("Status")}</th>
                <th className="pb-2 font-medium">{t("Opened")}</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((item) => (
                <tr className="whitespace-nowrap border-b border-border last:border-0" key={item.id}>
                  <td className="py-3 pe-4">{item.org_name}</td>
                  <td className="py-3 pe-4 font-medium text-foreground">{item.title || "-"}</td>
                  <td className="py-3 pe-4 text-muted-foreground">{item.detail || "-"}</td>
                  <td className="py-3 pe-4">
                    <Badge variant="outline">{item.status.replaceAll("_", " ")}</Badge>
                  </td>
                  <td className="py-3 text-muted-foreground">{formatDateTime(item.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ResponsiveTable>
      )}

      <div className="flex justify-center gap-2 pt-4">
        {cursor && (
          <Button asChild variant="outline">
            <Link href={copy.href}>{t("Back to newest")}</Link>
          </Button>
        )}
        {page.next_cursor && (
          <Button asChild variant="outline">
            <Link href={`${copy.href}?${new URLSearchParams({ cursor: page.next_cursor })}`}>{t("Older")}</Link>
          </Button>
        )}
      </div>
    </div>
  );
}
