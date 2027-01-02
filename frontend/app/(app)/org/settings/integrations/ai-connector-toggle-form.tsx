"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Switch } from "@nayanjaiswal1/kit/ui/switch";
import type { OrgAIConnectorConfig } from "@/lib/orgs/types";
import { saveAIConnectorConfigAction } from "@/app/(app)/org/settings/integrations/actions";
import { useGatedForm } from "@/hooks/use-gated-form";

interface AIConnectorToggleFormProps {
  orgId: string;
  config: OrgAIConnectorConfig;
}

export function AIConnectorToggleForm({ orgId, config }: AIConnectorToggleFormProps) {
  const { t, text } = useI18n();
  const [enabled, setEnabled] = useState(config.enabled);

  const [state, action, isPending] = useGatedForm(saveAIConnectorConfigAction);

  return (
    <form action={action} className="space-y-4">
      <input name="org_id" type="hidden" value={orgId} />
      <input name="enabled" type="hidden" value={enabled ? "true" : "false"} />

      <div className="flex items-start gap-4">
        <div className="flex-1">
          <Label className="text-sm font-medium text-foreground" htmlFor="ai-connector-toggle">
            {t("Allow members to connect their own AI")}
          </Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("Members can link Claude or ChatGPT to MindForge. It can read lessons, save notes and manage their calendar. Nothing is connected until a member opts in.")}
          </p>
        </div>
        <Switch checked={enabled} id="ai-connector-toggle" onCheckedChange={setEnabled} />
      </div>

      {state.outcome === "error" && (
        <p className="text-sm text-destructive" role="alert">{text(state.error)}</p>
      )}

      <div className="flex justify-end">
        <Button disabled={isPending} type="submit">
          {isPending ? t("Saving…") : t("Save changes")}
        </Button>
      </div>
    </form>
  );
}
