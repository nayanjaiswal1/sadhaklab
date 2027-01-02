"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import Link from "next/link";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Switch } from "@nayanjaiswal1/kit/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nayanjaiswal1/kit/ui/select";
import type { OrgAuthConfig } from "@/lib/orgs/types";
import { saveAuthConfigAction } from "@/app/(app)/org/settings/authentication/actions";
import { useGatedForm } from "@/hooks/use-gated-form";
import { SSO_PROVIDERS } from "@/lib/orgs/sso-providers";

interface AuthConfigFormProps {
  orgId: string;
  config: OrgAuthConfig;
}

export function AuthConfigForm({ orgId, config }: AuthConfigFormProps) {
  const { rich, t, text } = useI18n();
  const [ssoEnabled, setSsoEnabled] = useState(config.sso_enabled);
  const [ssoProvider, setSsoProvider] = useState(config.sso_provider ?? "");

  const [state, action, isPending] = useGatedForm(saveAuthConfigAction);

  return (
    <form action={action} className="space-y-6">
      <input name="org_id" type="hidden" value={orgId} />
      <input name="sso_enabled" type="hidden" value={ssoEnabled ? "true" : "false"} />
      {ssoEnabled && ssoProvider && (
        <input name="sso_provider" type="hidden" value={ssoProvider} />
      )}

      <div className="flex items-start gap-4">
        <div className="flex-1">
          <Label className="text-sm font-medium text-foreground" htmlFor="sso-toggle">
            {t("Single sign-on (SSO)")}
          </Label>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("Allow members to sign in using your identity provider.")}
          </p>
        </div>
        <Switch checked={ssoEnabled} id="sso-toggle" onCheckedChange={setSsoEnabled} />
      </div>

      {ssoEnabled && (
        <div className="space-y-1.5 ps-0">
          <Label htmlFor="sso-provider">{t("SSO provider")}</Label>
          <Select
            required
            defaultValue={ssoProvider || undefined}
            onValueChange={setSsoProvider}
          >
            <SelectTrigger aria-label={t("Select SSO provider")} className="w-full sm:w-64" id="sso-provider">
              <SelectValue placeholder={t("Select provider")} />
            </SelectTrigger>
            <SelectContent>
              {SSO_PROVIDERS.map((p) => (
                <SelectItem key={p.value} value={p.value}>{text(p.label)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {config.allowed_domains.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">{t("Allowed domains")}</p>
          <p className="text-xs text-muted-foreground">
            {rich("Managed from the {link} settings page.", { link: <Link key="link"
              className="text-primary underline-offset-2 hover:underline"
              href="/org/settings/domains"
            >
              {t("Domains")}
            </Link> })}
          </p>
          <div className="flex flex-wrap gap-1.5 mt-1">
            {config.allowed_domains.map((d) => (
              <span
                className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-mono text-foreground border border-border"
                key={d}
              >
                {d}
              </span>
            ))}
          </div>
        </div>
      )}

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
