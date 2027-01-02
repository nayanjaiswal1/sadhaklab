"use client";

import { useI18n } from "@/lib/i18n/context";
import { FilterPills } from "@/components/shared/filter-pills";
import { RelativeTime } from "@/components/shared/relative-time";
import { humanizeKey } from "@/lib/humanize";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Checkbox } from "@nayanjaiswal1/kit/ui/checkbox";

import ROUTES from "@/lib/routes";
import type { Invite } from "./invite-manager";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";

const STATUS_TABS = [
  { label: "Pending",  value: "pending" },
  { label: "Accepted", value: "accepted" },
  { label: "Revoked",  value: "revoked" },
  { label: "Expired",  value: "expired" },
  { label: "All",      value: "all" },
] as const;

type BadgeVariant = "default" | "secondary" | "destructive" | "outline";

function resolveStatus(invite: Invite): string {
  if (invite.accepted_at) return "accepted";
  if (invite.revoked_at) return "revoked";
  if (new Date(invite.expires_at) < new Date()) return "expired";
  return "pending";
}

function resolveStatusVariant(status: string): BadgeVariant {
  if (status === "accepted") return "default";
  if (status === "revoked") return "destructive";
  if (status === "expired") return "outline";
  return "secondary";
}


interface InviteTableProps {
  invites: Invite[];
  currentStatus: string;
  selected: Set<string>;
  onSelectionChange: (sel: Set<string>) => void;
  onRevoke: (inviteId: string) => void;
  onBatchRevoke: () => void;
  onBatchResend: () => void;
  onResend: (inviteId: string) => void;
}

export function InviteTable({
  invites,
  currentStatus,
  selected,
  onSelectionChange,
  onRevoke,
  onBatchRevoke,
  onBatchResend,
  onResend,
}: InviteTableProps) {
  const { t, text } = useI18n();
  const pendingInvites = invites.filter((i) => resolveStatus(i) === "pending");
  const allSelected =
    pendingInvites.length > 0 && pendingInvites.every((i) => selected.has(i.id));
  const someSelected =
    pendingInvites.some((i) => selected.has(i.id)) && !allSelected;

  function toggleSelectAll() {
    if (allSelected) {
      onSelectionChange(new Set());
    } else {
      onSelectionChange(new Set(pendingInvites.map((i) => i.id)));
    }
  }

  function toggleOne(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }


  return (
    <section className="flex flex-col gap-4">
      <h2 className="section-title">{t("Invites")}</h2>

      <FilterPills
        label={t("Filter invites by status")}
        pills={STATUS_TABS.map((tab) => ({
          label: tab.label,
          href: `${ROUTES.ORG_SETTINGS_INVITES}?status=${tab.value}`,
          active: currentStatus === tab.value,
        }))}
      />

      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 p-3 rounded-md bg-muted border border-border">
          <span className="text-sm text-muted-foreground shrink-0">
            {t("{size} selected", { size: selected.size })}
          </span>
          <Button size="sm" variant="destructive" onClick={onBatchRevoke}>
            {t("Revoke ({size})", { size: selected.size })}
          </Button>
          <Button size="sm" variant="outline" onClick={onBatchResend}>
            {t("Resend ({size})", { size: selected.size })}
          </Button>
        </div>
      )}

      {invites.length === 0 ? (
        <div className="empty-state py-10">
          <p className="font-medium">{t("No invites here")}</p>
          <p className="text-sm text-muted-foreground">
            {currentStatus === "pending"
              ? t("Send invitations using the form above.")
              : t("Nothing to show for this filter.")}
          </p>
        </div>
      ) : (
        <ResponsiveTable>
          <table className="w-full text-sm">
            <thead>
              <tr className="whitespace-nowrap border-b border-border text-start text-xs text-muted-foreground">
                <th className="pb-2 pe-3 w-8">
                  <Checkbox
                    aria-label={t("Select all pending invites")}
                    checked={allSelected ? true : someSelected ? "indeterminate" : false}
                    onCheckedChange={toggleSelectAll}
                  />
                </th>
                <th className="pb-2 pe-4 font-medium">{t("Email")}</th>
                <th className="pb-2 pe-4 font-medium hidden sm:table-cell">{t("Role")}</th>
                <th className="pb-2 pe-4 font-medium">{t("Status")}</th>
                <th className="pb-2 pe-4 font-medium hidden md:table-cell">{t("Sent")}</th>
                <th className="pb-2 pe-4 font-medium hidden md:table-cell">{t("Expires")}</th>
                <th className="pb-2 font-medium sr-only">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {invites.map((invite) => {
                const status = resolveStatus(invite);
                const isPending = status === "pending";
                return (
                  <tr
                    className="whitespace-nowrap hover:bg-muted/30 transition-colors duration-fast"
                    key={invite.id}
                  >
                    <td className="py-3 pe-3">
                      <Checkbox
                        aria-label={t("Select {email}", { email: invite.email })}
                        checked={selected.has(invite.id)}
                        disabled={!isPending}
                        onCheckedChange={() => toggleOne(invite.id)}
                      />
                    </td>
                    <td className="py-3 pe-4 font-medium">{invite.email}</td>
                    <td className="py-3 pe-4 hidden sm:table-cell">
                      <Badge variant="outline">{text(humanizeKey(invite.role))}</Badge>
                    </td>
                    <td className="py-3 pe-4">
                      <Badge variant={resolveStatusVariant(status)}>{text(humanizeKey(status))}</Badge>
                      {isPending && invite.email_status === "failed" && (
                        <Badge
                          className="ms-2"
                          title={text(invite.email_error) ?? undefined}
                          variant="destructive"
                        >
                          {t("Email failed")}
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 pe-4 text-muted-foreground hidden md:table-cell">
                      <RelativeTime iso={invite.created_at} />
                    </td>
                    <td className="py-3 pe-4 text-muted-foreground hidden md:table-cell">
                      {isPending ? <RelativeTime iso={invite.expires_at} /> : "-"}
                    </td>
                    <td className="py-3 text-end">
                      {isPending && invite.email_status === "failed" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onResend(invite.id)}
                        >
                          {t("Resend")}
                        </Button>
                      )}
                      {isPending && (
                        <Button
                          aria-label={t("Revoke invite for {email}", { email: invite.email })}
                          className="text-destructive hover:text-destructive"
                          size="sm"
                          variant="ghost"
                          onClick={() => onRevoke(invite.id)}
                        >
                          {t("Revoke")}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ResponsiveTable>
      )}
    </section>
  );
}
