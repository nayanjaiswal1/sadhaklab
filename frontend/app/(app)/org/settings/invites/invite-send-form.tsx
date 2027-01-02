"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Textarea } from "@nayanjaiswal1/kit/ui/textarea";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@nayanjaiswal1/kit/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@nayanjaiswal1/kit/ui/select";
import { INVITE_ROLE_OPTIONS, PLACEHOLDER_DOMAIN } from "@/lib/constants";
import { EMAIL_RE, parseEmails } from "@/lib/orgs/invite-emails";

const Schema = z.object({
  emailsRaw: z.string().min(1, "Enter at least one email address"),
  role: z.string().min(1, "Select a role"),
});

type FormData = z.infer<typeof Schema>;

interface InviteSendFormProps {
  onSend: (emails: string[], role: string) => Promise<boolean>;
}

export function InviteSendForm({ onSend }: InviteSendFormProps) {
  const { t, text } = useI18n();
  const form = useForm<FormData>({
    resolver: withLocalizedErrors(zodResolver(Schema), text),
    defaultValues: { emailsRaw: "", role: "learner" },
  });

  async function onSubmit(data: FormData) {
    const emails = parseEmails(data.emailsRaw);
    const invalid = emails.filter((e) => !EMAIL_RE.test(e));
    if (invalid.length > 0) {
      form.setError("emailsRaw", { message: t("Fix or remove these before sending: {invalid}", { invalid: invalid.join(", ") }) });
      return;
    }
    if (await onSend(emails, data.role)) form.reset();
  }

  return (
    <section className="card-base">
      <h2 className="section-title mb-4">{t("Invite people")}</h2>
      <Form {...form}>
        <form className="form-stack" onSubmit={form.handleSubmit(onSubmit)}>
          <FormField
            control={form.control}
            name="emailsRaw"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("Email addresses")}</FormLabel>
                <FormControl>
                  <Textarea
                    {...field}
                    className="font-mono text-sm resize-y"
                    placeholder={
                      `alice@${PLACEHOLDER_DOMAIN}\nbob@${PLACEHOLDER_DOMAIN}\n\n${t("or paste CSV: {example}", { example: `alice@${PLACEHOLDER_DOMAIN}, bob@${PLACEHOLDER_DOMAIN}` })}`
                    }
                    rows={5}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="stack-md items-end">
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem className="w-full sm:w-44">
                  <FormLabel>{t("Role")}</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue>{text(INVITE_ROLE_OPTIONS.find((o) => o.value === field.value)?.label)}</SelectValue>
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {INVITE_ROLE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {text(opt.label)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <Button
              className="w-full sm:w-auto"
              disabled={form.formState.isSubmitting}
              type="submit"
            >
              {form.formState.isSubmitting ? t("Sending…") : t("Send invites")}
            </Button>
          </div>
        </form>
      </Form>
    </section>
  );
}
