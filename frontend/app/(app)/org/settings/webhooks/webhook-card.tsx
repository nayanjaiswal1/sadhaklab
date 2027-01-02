"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import type { ActionResult } from "@/lib/server/api";
import ROUTES from "@/lib/routes";
import type { WebhookEndpoint } from "@/lib/orgs/webhooks";
import {
  deleteWebhookAction,
  rotateWebhookSecretAction,
  testWebhookAction,
} from "@/app/(app)/org/settings/webhooks/actions";
import { SigningSecret, WebhookForm } from "@/app/(app)/org/settings/webhooks/webhook-form";
import { useActionTransition } from "@/lib/use-action-transition";

interface WebhookCardProps {
  endpoint: WebhookEndpoint;
  events: string[];
}

interface CardState {
  confirm: "rotate" | "delete" | null;
  secret: string | null;
}

export function WebhookCard({ endpoint, events }: WebhookCardProps) {
  const { t, text } = useI18n();
  const [{ confirm, secret }, setState] = useState<CardState>({ confirm: null, secret: null });
  const [pending, start] = useActionTransition();
  const setConfirm = (next: CardState["confirm"]) => setState((s) => ({ ...s, confirm: next }));

  const run = (action: (id: string) => Promise<ActionResult<WebhookEndpoint> | ActionResult>, done: string) =>
    start(async () => {
      const res = await action(endpoint.id);
      setState((s) => ({ confirm: null, secret: res.data?.secret ?? s.secret }));
      if (res.ok) toast.success(done);
      else toast.error(text(res.error ?? "Something went wrong."));
    });

  return (
    <section aria-label={endpoint.url} className="card-base space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="subsection-title min-w-0 flex-1 break-all font-mono">{endpoint.url}</h2>
        <Badge variant={endpoint.active ? "default" : "outline"}>{endpoint.active ? t("On") : t("Off")}</Badge>
      </div>
      {endpoint.description && <p className="text-sm text-muted-foreground">{endpoint.description}</p>}
      {secret && <SigningSecret secret={secret} />}
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href={ROUTES.orgSettingsWebhook(endpoint.id)}>{t("Delivery log")}</Link>
        </Button>
        <Button disabled={pending || !endpoint.active} size="sm" type="button" variant="outline" onClick={() => run(testWebhookAction, t("Test event queued. It is sent within a minute."))}>
          {t("Send test event")}
        </Button>
        <Button disabled={pending} size="sm" type="button" variant="outline" onClick={() => setConfirm("rotate")}>
          {t("Replace secret")}
        </Button>
        <Button disabled={pending} size="sm" type="button" variant="outline" onClick={() => setConfirm("delete")}>
          {t("Delete")}
        </Button>
      </div>
      <details>
        <summary className="cursor-pointer text-sm font-medium">{t("Edit")}</summary>
        <div className="mt-4">
          <WebhookForm endpoint={endpoint} events={events} />
        </div>
      </details>
      <ConfirmDialog
        destructive
        confirmLabel={confirm === "delete" ? t("Delete webhook") : t("Replace secret")}
        description={
          confirm === "delete"
            ? t("Events stop being sent and the delivery log is removed.")
            : t("The current secret stops working at once. Update your receiver with the new one.")
        }
        open={confirm !== null}
        pending={pending}
        title={confirm === "delete" ? t("Delete this webhook?") : t("Replace the signing secret?")}
        onConfirm={() =>
          confirm === "delete" ? run(deleteWebhookAction, t("Webhook deleted.")) : run(rotateWebhookSecretAction, t("Secret replaced."))
        }
        onOpenChange={(open) => !open && setConfirm(null)}
      />
    </section>
  );
}
