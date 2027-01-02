"use client";

import { useI18n } from "@/lib/i18n/context";
import { startTransition, useActionState, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { Switch } from "@nayanjaiswal1/kit/ui/switch";
import { DNS_VERIFICATION_LABEL, DNS_VERIFICATION_VALUE_PREFIX } from "@/lib/constants";
import type { Domain } from "@/lib/orgs/types";
import {
  verifyDomainAction,
  toggleAutoJoinAction,
  removeDomainAction,
  type DomainActionState,
} from "@/app/(app)/org/settings/domains/actions";
import { useGatedForm } from "@/hooks/use-gated-form";

interface DomainCardProps {
  domain: Domain;
  orgId: string;
}

function DomainCard({ domain, orgId }: DomainCardProps) {
  const { t } = useI18n();
  const [verifyState, verifyAction, verifyPending] = useActionState<DomainActionState, FormData>(
    verifyDomainAction,
    {},
  );
  const [toggleState, toggleAction, togglePending] = useGatedForm(toggleAutoJoinAction);
  const [removeState, removeAction, removePending] = useGatedForm(removeDomainAction, t("Domain removed."));
  const [confirmRemove, setConfirmRemove] = useState(false);

  const error = verifyState.error ?? toggleState.error ?? removeState.error;

  function submit(action: (data: FormData) => void, extra: Record<string, string> = {}) {
    const data = new FormData();
    for (const [key, value] of Object.entries({ org_id: orgId, domain_id: domain.id, ...extra })) data.set(key, value);
    startTransition(() => action(data));
  }

  return (
    <div className="card-base space-y-4">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-medium text-foreground">{domain.domain}</span>
          {domain.verified ? (
            <Badge className="gap-1" variant="default">
              <CheckCircle2 aria-hidden className="h-3 w-3" />{" "}{t("Verified")}
            </Badge>
          ) : (
            <Badge className="gap-1" variant="outline">
              <XCircle aria-hidden className="h-3 w-3 text-muted-foreground" />{" "}{t("Unverified")}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span aria-hidden className="text-sm text-muted-foreground">{t("Auto-join")}</span>
          <Switch
            aria-label={t("Auto-join for {domain}", { domain: domain.domain })}
            checked={domain.auto_join_enabled}
            disabled={togglePending}
            onCheckedChange={(on) => submit(toggleAction, { enabled: String(on) })}
          />
        </div>
      </div>

      {!domain.verified && (
        <div className="rounded-md bg-muted p-3 space-y-1">
          <p className="text-xs font-medium text-muted-foreground">
            {t("Add this DNS TXT record, then select Verify now:")}
          </p>
          <p className="text-xs text-muted-foreground">{t("Name")}</p>
          <p className="font-mono text-xs text-foreground break-all select-all">
            {DNS_VERIFICATION_LABEL}.{domain.domain}
          </p>
          <p className="text-xs text-muted-foreground">{t("Value")}</p>
          <p className="font-mono text-xs text-foreground break-all select-all">
            {DNS_VERIFICATION_VALUE_PREFIX}{domain.verification_token}
          </p>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        {!domain.verified && (
          <form action={verifyAction}>
            <input name="org_id" type="hidden" value={orgId} />
            <input name="domain_id" type="hidden" value={domain.id} />
            <Button disabled={verifyPending} size="sm" type="submit" variant="secondary">
              {verifyPending ? t("Checking…") : t("Verify now")}
            </Button>
          </form>
        )}

        <Button
          aria-label={t("Remove domain {domain}", { domain: domain.domain })}
          className="text-destructive hover:text-destructive"
          disabled={removePending}
          size="sm"
          variant="outline"
          onClick={() => setConfirmRemove(true)}
        >
          {t("Remove")}
        </Button>
        <ConfirmDialog
          destructive
          confirmLabel={t("Remove domain")}
          description={t("People with a {domain} address stop joining automatically. To use it again you have to add and verify it from the start.", { domain: domain.domain })}
          open={confirmRemove}
          title={t("Remove {domain}?", { domain: domain.domain })}
          onConfirm={() => submit(removeAction)}
          onOpenChange={setConfirmRemove}
        />
      </div>

      {error && (
        <p className="text-xs text-destructive" role="alert">{error}</p>
      )}
    </div>
  );
}

interface DomainListProps {
  domains: Domain[];
  orgId: string;
}

export function DomainList({ domains, orgId }: DomainListProps) {
  const { t } = useI18n();
  if (domains.length === 0) {
    return (
      <div className="empty-state py-10">
        <p className="text-sm text-muted-foreground">{t("No domains added yet.")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {domains.map((domain) => (
        <DomainCard domain={domain} key={domain.id} orgId={orgId} />
      ))}
    </div>
  );
}
