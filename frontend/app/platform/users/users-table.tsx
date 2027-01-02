"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import Link from "next/link";

import { Checkbox } from "@nayanjaiswal1/kit/ui/checkbox";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { LabeledField } from "@/components/shared/labeled-field";
import { TierSelector } from "@/components/shared/tier-selector";
import ROUTES from "@/lib/routes";
import type { PricingTier } from "@/lib/server/pricing";
import { TIER_REASON_MAX, USER_BULK_MAX, capSelection, type PlatformUser } from "@/lib/platform-users";
import { bulkSetUserTierAction, setUserTierAction } from "./actions";
import { SessionLimitInput } from "./session-limit-input";
import { TierHistoryDialog } from "./tier-history-dialog";
import { StaffControl } from "./staff-control";
import { EmailText } from "@/components/shared/email-text";

interface UsersTableProps {
  users: PlatformUser[];
  tiers: PricingTier[];
  /** The signed-in Platform owner; null for staff, who cannot open accounts or manage roles. */
  ownerId: string | null;
}

export function UsersTable({ users, tiers, ownerId }: UsersTableProps) {
  const { t } = useI18n();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [reason, setReason] = useState("");

  const toggle = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const allSelected = users.length > 0 && users.every((u) => selected.has(u.id));
  const { ids, capped } = capSelection(selected);

  if (users.length === 0) {
    return (
      <div className="empty-state">
        <p className="text-muted-foreground">{t("No one matches that search.")}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <LabeledField className="w-full sm:w-80" htmlFor="plan-reason" label={t("Reason for a plan change (optional)")}>
          <Input id="plan-reason" maxLength={TIER_REASON_MAX} onChange={(e) => setReason(e.target.value)} value={reason} />
        </LabeledField>
        {selected.size > 0 && (
          <>
            <TierSelector
              ariaLabel={t("Move {length} selected to a tier", { length: ids.length })}
              onSelect={async (tierId) => {
                const res = await bulkSetUserTierAction(ids, reason, tierId);
                if (!res.error) setSelected(new Set());
                return res;
              }}
              placeholder={t("Move {length} selected to…", { length: ids.length })}
              successMessage={t("Selected people moved.")}
              tiers={tiers}
            />
            {capped && (
              <p className="text-sm text-muted-foreground">
                {t("Only the first {USERBULKMAX} selected people are moved at once.", { USERBULKMAX: USER_BULK_MAX })}
              </p>
            )}
          </>
        )}
      </div>

      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="whitespace-nowrap border-b border-border text-start text-muted-foreground">
              <th className="pb-2 pe-4">
                <Checkbox
                  aria-label={t("Select all")}
                  checked={allSelected}
                  onCheckedChange={(on) => setSelected(on === true ? new Set(users.map((u) => u.id)) : new Set())}
                />
              </th>
              <th className="pb-2 pe-6 font-medium">{t("Name")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Email")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Plan")}</th>
              <th className="pb-2 pe-6 font-medium">{t("Device limit")}</th>
              <th className="pb-2 pe-6 font-medium">{t("History")}</th>
              {ownerId && <th className="pb-2 font-medium">{t("Staff")}</th>}
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr className="whitespace-nowrap border-b border-border last:border-0 hover:bg-muted/50" key={u.id}>
                <td className="py-3 pe-4">
                  <Checkbox
                    aria-label={t("Select {name}", { name: u.name })}
                    checked={selected.has(u.id)}
                    onCheckedChange={(on) => toggle(u.id, on === true)}
                  />
                </td>
                <td className="py-3 pe-6 font-medium">
                  {ownerId ? (
                    <Link className="hover:underline" href={ROUTES.platformUser(u.id)}>
                      {u.name}
                    </Link>
                  ) : (
                    u.name
                  )}
                </td>
                <td className="py-3 pe-6 text-muted-foreground"><EmailText email={u.email} /></td>
                <td className="py-3 pe-6">
                  <TierSelector
                    ariaLabel={t("Plan for {name}", { name: u.name })}
                    currentTierId={u.tier_id}
                    onSelect={(tierId) => setUserTierAction(u.id, reason, tierId)}
                    tiers={tiers}
                  />
                </td>
                <td className="py-3 pe-6">
                  <SessionLimitInput override={u.session_limit_override} userId={u.id} userName={u.name} />
                </td>
                <td className="py-3 pe-6">
                  <TierHistoryDialog userId={u.id} userName={u.name} />
                </td>
                {ownerId && (
                  <td className="py-3">
                    <StaffControl isSelf={u.id === ownerId} name={u.name} role={u.platform_role} userId={u.id} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
