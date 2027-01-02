"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import {
  connectMeetingProviderAction,
  disconnectMeetingProviderAction,
  setDefaultMeetingProviderAction,
} from "@/app/(app)/org/settings/integrations/actions";
import type { MeetingProvider } from "@/lib/meetings";

export function MeetingProviderRow({ provider }: { provider: MeetingProvider }) {
  const { t, text, formatDate } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function connect() {
    startTransition(async () => {
      const result = await connectMeetingProviderAction(provider.provider);
      if (result.data?.authorize_url) window.location.assign(result.data.authorize_url);
      else toast.error(text(result.error ?? "Could not start the connection."));
    });
  }

  function setDefault(next: string) {
    startTransition(async () => {
      const result = await setDefaultMeetingProviderAction(next);
      if (result.error) toast.error(text(result.error));
      else toast.success(next ? t("New sessions use {label}.", { label: provider.label }) : t("New sessions use manual links."));
    });
  }

  function disconnect() {
    startTransition(async () => {
      const result = await disconnectMeetingProviderAction(provider.provider);
      setConfirming(false);
      if (result.error) toast.error(text(result.error));
      else toast.success(t("{label} disconnected.", { label: provider.label }));
    });
  }

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-4">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
          {provider.label}
          {provider.is_default && <Badge variant="secondary">{t("Used for new sessions")}</Badge>}
          {provider.expired && <Badge variant="destructive">{t("Reconnect needed")}</Badge>}
        </p>
        <p className="text-sm text-muted-foreground">
          {provider.connected
            ? provider.connected_at
              ? t("Connected by {name} on {date}", { name: provider.connected_by ?? t("a former member"), date: formatDate(provider.connected_at) })
              : t("Connected by {name}", { name: provider.connected_by ?? t("a former member") })
            : t("Not connected")}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {(!provider.connected || provider.expired) && (
          <Button disabled={pending} onClick={connect}>{provider.connected ? t("Reconnect") : t("Connect {label}", { label: provider.label })}</Button>
        )}
        {provider.connected && (
          <>
            <Button disabled={pending} variant="outline" onClick={() => setDefault(provider.is_default ? "" : provider.provider)}>
              {provider.is_default ? t("Use manual links") : t("Use for new sessions")}
            </Button>
            <Button disabled={pending} variant="ghost" onClick={() => setConfirming(true)}>{t("Disconnect")}</Button>
          </>
        )}
      </div>
      <ConfirmDialog
        confirmLabel={t("Disconnect")}
        description={t("Links that already exist keep working, but moving or cancelling those sessions no longer changes the room.")}
        destructive
        open={confirming}
        pending={pending}
        title={t("Disconnect {label}?", { label: provider.label })}
        onConfirm={disconnect}
        onOpenChange={setConfirming}
      />
    </li>
  );
}
