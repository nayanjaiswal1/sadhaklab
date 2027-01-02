"use client";

import { useI18n } from "@/lib/i18n/context";
import { PLACEHOLDER_DOMAIN } from "@/lib/constants";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nayanjaiswal1/kit/ui/select";
import { addDomainAction } from "@/app/(app)/org/settings/domains/actions";
import { useGatedForm } from "@/hooks/use-gated-form";

interface AddDomainFormProps {
  orgId: string;
}

export function AddDomainForm({ orgId }: AddDomainFormProps) {
  const { t, text } = useI18n();
  const [state, action, isPending] = useGatedForm(addDomainAction);

  return (
    <form action={action} className="space-y-4">
      <input name="org_id" type="hidden" value={orgId} />

      <div className="stack-md">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="domain-input">{t("Domain")}</Label>
          <Input
            required
            id="domain-input"
            name="domain"
            placeholder={`${PLACEHOLDER_DOMAIN}`}
            type="text"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="verification-method">{t("Verification method")}</Label>
          <Select defaultValue="dns_txt" name="verification_method">
            <SelectTrigger aria-label={t("Select verification method")} id="verification-method">
              <SelectValue placeholder={t("Select method")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="dns_txt">{t("DNS TXT record")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {state.outcome === "error" && (
        <p className="text-sm text-destructive" role="alert">{text(state.error)}</p>
      )}

      <Button disabled={isPending} type="submit">
        {isPending ? t("Adding…") : t("Add domain")}
      </Button>
    </form>
  );
}
