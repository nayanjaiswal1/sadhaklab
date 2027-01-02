"use client";

import type { I18n } from "@/lib/i18n/translate";
import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import type { ScimConfig } from "@/lib/orgs/types";
import {
  issueScimTokenAction,
  revokeScimTokenAction,
} from "@/app/(app)/org/settings/authentication/scim-actions";
import { useActionTransition } from "@/lib/use-action-transition";

interface ScimCardProps {
  config: ScimConfig;
}

type Confirm = "rotate" | "revoke" | null;

async function copy(value: string, what: string, t: I18n["t"]) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(t("{label} copied.", { label: what }));
  } catch {
    toast.error(t("Couldn't copy. Select the text and copy it manually."));
  }
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useI18n();
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-md border bg-muted px-3 py-2 text-sm">{value}</code>
        <Button aria-label={t("Copy {label}", { label })} className="touch-target" size="icon" type="button" variant="outline" onClick={() => copy(value, label, t)}>
          <Copy aria-hidden className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

export function ScimCard({ config }: ScimCardProps) {
  const { t, text, formatDate, formatDateTime, rich } = useI18n();
  const [secret, setSecret] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [pending, start] = useActionTransition();
  const token = config.token;

  const issue = () =>
    start(async () => {
      const res = await issueScimTokenAction();
      setConfirm(null);
      if (!res.ok || !res.data?.secret) {
        toast.error(text(res.error ?? "Failed to create the SCIM token."));
        return;
      }
      setSecret(res.data.secret);
    });

  const revoke = () =>
    start(async () => {
      const res = await revokeScimTokenAction();
      setConfirm(null);
      if (!res.ok) {
        toast.error(text(res.error ?? "Failed to revoke the SCIM token."));
        return;
      }
      setSecret(null);
      toast.success(t("SCIM token revoked. Your identity provider can no longer sync."));
    });

  return (
    <div className="form-stack">
      <CopyRow label={t("SCIM base URL")} value={config.base_url} />
      {secret && (
        <div className="space-y-2">
          <CopyRow label={t("Bearer token")} value={secret} />
          <p className="text-sm text-muted-foreground">
            {t("Paste this into your identity provider now. It is stored hashed and won't be shown again.")}
          </p>
        </div>
      )}
      {token && !secret && (
        <p className="text-sm text-muted-foreground">
          {token.last_used_at
            ? rich("Active token {token} created {created}, last used {used}.", { token: <code key="token">{token.prefix}…</code>, created: formatDate(token.created_at), used: formatDateTime(token.last_used_at) })
            : rich("Active token {token} created {created}, not used yet.", { token: <code key="token">{token.prefix}…</code>, created: formatDate(token.created_at) })}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        {token ? (
          <>
            <Button className="touch-target" disabled={pending} type="button" variant="outline" onClick={() => setConfirm("revoke")}>
              {t("Revoke token")}
            </Button>
            <Button className="touch-target" disabled={pending} type="button" onClick={() => setConfirm("rotate")}>
              {t("Rotate token")}
            </Button>
          </>
        ) : (
          <Button className="touch-target" disabled={pending} type="button" onClick={issue}>
            {pending ? t("Creating…") : t("Create SCIM token")}
          </Button>
        )}
      </div>
      <ConfirmDialog
        confirmLabel={t("Rotate token")}
        description={t("The current token stops working immediately. Update your identity provider with the new one or provisioning will fail.")}
        destructive
        open={confirm === "rotate"}
        pending={pending}
        title={t("Rotate the SCIM token?")}
        onConfirm={issue}
        onOpenChange={(open) => !open && setConfirm(null)}
      />
      <ConfirmDialog
        confirmLabel={t("Revoke token")}
        description={t("Your identity provider will no longer be able to provision members or groups. Existing members are not affected.")}
        destructive
        open={confirm === "revoke"}
        pending={pending}
        title={t("Revoke the SCIM token?")}
        onConfirm={revoke}
        onOpenChange={(open) => !open && setConfirm(null)}
      />
    </div>
  );
}
