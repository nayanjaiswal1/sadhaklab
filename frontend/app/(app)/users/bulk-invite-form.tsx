"use client";

import { useI18n } from "@/lib/i18n/context";
import { INVITE_ROLE_OPTIONS, PLACEHOLDER_DOMAIN } from "@/lib/constants";
import { EMAIL_RE, parseEmails, SKIPPED_REASON_LABEL } from "@/lib/orgs/invite-emails";
import * as React from "react";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Label } from "@nayanjaiswal1/kit/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nayanjaiswal1/kit/ui/select";
import { Textarea } from "@nayanjaiswal1/kit/ui/textarea";
import type { OrgRole } from "@/lib/orgs/types";
import { bulkCreateInvitesAction } from "@/app/(app)/users/actions";


interface Props {
  orgId: string;
}

export function BulkInviteForm({ orgId }: Props) {
  const { t, text, plural } = useI18n();
  const [draft, setDraft] = React.useState("");
  const [role, setRole] = React.useState<OrgRole>("learner");
  const [submitting, setSubmitting] = React.useState(false);
  const [skipped, setSkipped] = React.useState<{ email: string; reason: string }[] | null>(null);

  const emails = parseEmails(draft);
  const invalidCount = emails.filter((e) => !EMAIL_RE.test(e)).length;

  async function handleSubmit() {
    if (emails.length === 0) return;
    setSubmitting(true);
    setSkipped(null);
    const result = await bulkCreateInvitesAction(orgId, emails, role);
    setSubmitting(false);

    if (result.error) {
      toast.error(text(result.error));
      return;
    }

    const { queued, skipped: skippedResult } = result.data ?? { queued: 0, skipped: [] };
    if (queued > 0) {
      toast.success(plural({ one: "{count} invite queued.", other: "{count} invites queued." }, queued));
      setDraft("");
    }
    setSkipped(skippedResult.length > 0 ? skippedResult : null);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-1.5">
        <Label htmlFor="bulk-emails">{t("Email addresses")}</Label>
        <Textarea
          className="min-h-32 font-mono text-sm"
          id="bulk-emails"
          placeholder={`one@${PLACEHOLDER_DOMAIN}\ntwo@${PLACEHOLDER_DOMAIN}, three@${PLACEHOLDER_DOMAIN}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {t("One per line, or separated by commas/spaces.")}
          {emails.length > 0 && ` ${plural({ one: "{count} address found.", other: "{count} addresses found." }, emails.length)}`}
          {invalidCount > 0 && ` ${t("{count} look invalid and will be skipped.", { count: invalidCount })}`}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="bulk-role">{t("Role")}</Label>
        <Select value={role} onValueChange={(v) => setRole(v as OrgRole)}>
          <SelectTrigger aria-label={t("Select a role")} id="bulk-role">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {INVITE_ROLE_OPTIONS.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {text(opt.label)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {skipped && (
        <div className="rounded-md border border-dashed border-border p-3">
          <p className="text-xs font-medium text-muted-foreground mb-1.5">
            {t("{count} skipped", { count: skipped.length })}
          </p>
          <ul className="space-y-0.5 text-xs text-muted-foreground max-h-24 overflow-y-auto">
            {skipped.map((s) => (
              <li key={s.email}>
                {s.email}: {text(SKIPPED_REASON_LABEL[s.reason]) ?? s.reason}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Button disabled={emails.length === 0 || submitting} onClick={() => void handleSubmit()}>
        {submitting ? t("Queuing…") : emails.length > 0 ? t("Invite ({count})", { count: emails.length }) : t("Invite")}
      </Button>
    </div>
  );
}
