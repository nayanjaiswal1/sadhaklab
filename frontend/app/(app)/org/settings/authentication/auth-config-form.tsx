"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { PLACEHOLDER_DOMAIN } from "@/lib/constants";
import { Input } from "@nayanjaiswal1/kit/ui/input";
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
  const { t, text } = useI18n();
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

      <div className="space-y-1.5">
        <Label htmlFor="allowed-domains">{t("Allowed email domains")}</Label>
        <Input
          aria-describedby="allowed-domains-help"
          defaultValue={config.allowed_domains.join(", ")}
          id="allowed-domains"
          name="allowed_domains"
          placeholder={PLACEHOLDER_DOMAIN}
        />
        <p className="text-xs text-muted-foreground" id="allowed-domains-help">
          {t("Separate domains with commas. Only people with these email domains can join. Leave blank to allow any email. Current members stay.")}
        </p>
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
