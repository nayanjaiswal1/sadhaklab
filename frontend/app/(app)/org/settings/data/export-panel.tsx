"use client";

import { useI18n } from "@/lib/i18n/context";
import { useActionState } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { RefreshPoller } from "@nayanjaiswal1/kit/ui/refresh-poller";
import { formatBytes } from "@/lib/utils";
import type { OrgDataExport } from "@/lib/orgs/types";
import { requestOrgExportAction } from "@/app/(app)/org/settings/data/actions";

interface ExportPanelProps {
  exports: OrgDataExport[];
}

const STATUS_LABEL: Record<OrgDataExport["status"], string> = {
  queued: "Waiting to start",
  running: "Preparing",
  ready: "Ready",
  failed: "Failed",
  expired: "Expired",
};


export function ExportPanel({ exports }: ExportPanelProps) {
  const { t, text, formatDateTime } = useI18n();
  const inFlight = exports.some((e) => e.status === "queued" || e.status === "running");
  const [, request, pending] = useActionState(async () => {
    const res = await requestOrgExportAction();
    if (res.ok) toast.success(t("Export started. It appears below when it is ready."));
    else toast.error(text(res.error ?? "Could not start the export."));
    return res;
  }, null);

  return (
    <div className="flex flex-col gap-4">
      <RefreshPoller active={inFlight} />
      <form action={request} className="flex justify-end">
        <Button disabled={pending || inFlight} type="submit">
          {pending || inFlight ? t("Preparing export…") : t("Request export")}
        </Button>
      </form>
      {exports.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("No exports yet.")}</p>
      ) : (
        <ResponsiveTable>
          <table className="w-full text-sm">
            <thead>
              <tr className="whitespace-nowrap text-start text-muted-foreground">
                <th className="py-2 pe-4 font-medium">{t("Requested")}</th>
                <th className="py-2 pe-4 font-medium">{t("By")}</th>
                <th className="py-2 pe-4 font-medium">{t("Status")}</th>
                <th className="py-2 pe-4 font-medium">{t("Size")}</th>
                <th className="py-2 pe-4 font-medium">{t("Link expires")}</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">{t("Download")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {exports.map((e) => (
                <tr className="whitespace-nowrap border-t border-border" key={e.id}>
                  <td className="py-2 pe-4">{formatDateTime(e.created_at)}</td>
                  <td className="py-2 pe-4 whitespace-normal">{e.requested_by_name || t("Removed user")}</td>
                  <td className="py-2 pe-4">
                    <Badge variant={e.status === "failed" ? "destructive" : "secondary"}>{text(STATUS_LABEL[e.status])}</Badge>
                  </td>
                  <td className="py-2 pe-4">{e.size_bytes === null ? "-" : formatBytes(e.size_bytes)}</td>
                  <td className="py-2 pe-4">{e.status === "ready" || e.status === "expired" ? (e.expires_at ? formatDateTime(e.expires_at) : "-") : "-"}</td>
                  <td className="py-2">
                    {e.downloadable && (
                      <Button asChild size="sm" variant="outline">
                        <a href={`/api/org-data/exports/${e.id}/download`}>
                          <Download aria-hidden className="size-4" />{" "}{t("Download")}
                        </a>
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ResponsiveTable>
      )}
    </div>
  );
}
