"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { FormSwitchField } from "@nayanjaiswal1/kit/ui/form-switch-field";
import { FormTextareaField } from "@nayanjaiswal1/kit/ui/form-textarea-field";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import type { OrgSecurityPolicy } from "@/lib/orgs/types";
import {
  saveSecurityPolicyAction,
  type SecurityPolicyInput,
} from "@/app/(app)/org/settings/authentication/security-policy-actions";

const optionalMinutes = (min: number, max: number, message: string) =>
  z
    .string()
    .regex(/^\d*$/, "Enter a whole number of minutes")
    .refine((v) => v === "" || (Number(v) >= min && Number(v) <= max), message);

const Schema = z.object({
  require_mfa: z.boolean(),
  mfa_grace_days: z.string().regex(/^\d+$/, "Enter a whole number of days").refine((v) => Number(v) <= 90, "At most 90 days"),
  session_max_minutes: optionalMinutes(15, 43200, "Enter 15 to 43200 minutes"),
  session_idle_minutes: optionalMinutes(5, 10080, "Enter 5 to 10080 minutes"),
  ip_allowlist: z.string(),
});
type FormData = z.infer<typeof Schema>;

interface SecurityPolicyFormProps {
  orgId: string;
  policy: OrgSecurityPolicy;
}

function toInput(data: FormData, confirmLockout: boolean): SecurityPolicyInput {
  return {
    require_mfa: data.require_mfa,
    mfa_grace_days: Number(data.mfa_grace_days),
    session_max_minutes: data.session_max_minutes === "" ? null : Number(data.session_max_minutes),
    session_idle_minutes: data.session_idle_minutes === "" ? null : Number(data.session_idle_minutes),
    ip_allowlist: data.ip_allowlist.split(/[\s,]+/).filter(Boolean),
    confirm_lockout: confirmLockout,
  };
}

export function SecurityPolicyForm({ orgId, policy }: SecurityPolicyFormProps) {
  const { t, text, plural } = useI18n();
  const [lockout, setLockout] = useState<FormData | null>(null);
  const form = useForm<FormData>({
    resolver: withLocalizedErrors(zodResolver(Schema), text),
    defaultValues: {
      require_mfa: policy.require_mfa,
      mfa_grace_days: String(policy.mfa_grace_days),
      session_max_minutes: policy.session_max_minutes?.toString() ?? "",
      session_idle_minutes: policy.session_idle_minutes?.toString() ?? "",
      ip_allowlist: policy.ip_allowlist.join("\n"),
    },
  });

  const save = async (data: FormData, confirmLockout: boolean) => {
    const res = await saveSecurityPolicyAction(orgId, toInput(data, confirmLockout));
    if (res.code === "ip_lockout") {
      setLockout(data);
      return;
    }
    if (!res.ok) {
      toast.error(text(res.error ?? "Failed to save the security policy."));
      return;
    }
    setLockout(null);
    form.reset(data);
    toast.success(t("Security policy saved."));
  };

  const requireMfa = useWatch({ control: form.control, name: "require_mfa" });

  return (
    <Form {...form}>
      <form className="form-stack" onSubmit={form.handleSubmit((d) => save(d, false))}>
        <FormSwitchField
          control={form.control}
          description={
            policy.members_without_mfa > 0
              ? plural({ one: "{count} active member has no MFA yet.", other: "{count} active members have no MFA yet." }, policy.members_without_mfa)
              : t("Every active member already has MFA.")
          }
          label={t("Require MFA for all members")}
          name="require_mfa"
        />
        {requireMfa && (
          <FormInputField
            control={form.control}
            description={t("Members without MFA can keep signing in for this many days, then must set it up first. 0 means their next sign-in.")}
            inputMode="numeric"
            label={t("MFA grace period (days)")}
            name="mfa_grace_days"
          />
        )}
        <div className="grid-responsive-2">
          <FormInputField
            control={form.control}
            description={t("Members are signed out this long after they signed in. Leave blank for no limit.")}
            inputMode="numeric"
            label={t("Session lifetime (minutes)")}
            name="session_max_minutes"
          />
          <FormInputField
            control={form.control}
            description={t("Members are signed out after this long without activity. Leave blank for no limit.")}
            inputMode="numeric"
            label={t("Idle timeout (minutes)")}
            name="session_idle_minutes"
          />
        </div>
        <FormTextareaField
          className="font-mono"
          control={form.control}
          description={t("One IP address or CIDR range per line (e.g. 203.0.113.0/24). Members outside the list are refused. Leave empty to allow any network. You are connecting from {yourIp}.", { yourIp: policy.your_ip })}
          label={t("Allowed IP ranges")}
          name="ip_allowlist"
          rows={4}
        />
        <div className="flex justify-end">
          <Button disabled={form.formState.isSubmitting || !form.formState.isDirty} type="submit">
            {form.formState.isSubmitting ? t("Saving…") : t("Save policy")}
          </Button>
        </div>
      </form>
      <ConfirmDialog
        confirmLabel={t("Save and risk lock-out")}
        description={t("Your current address ({yourIp}) is not in this list. Once saved, you will not be able to open this organization from here.", { yourIp: policy.your_ip })}
        destructive
        open={lockout !== null}
        pending={form.formState.isSubmitting}
        title={t("Lock yourself out?")}
        onConfirm={() => lockout && save(lockout, true)}
        onOpenChange={(open) => !open && setLockout(null)}
      />
    </Form>
  );
}
