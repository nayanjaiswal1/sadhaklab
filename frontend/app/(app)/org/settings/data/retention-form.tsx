"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { translateOptions } from "@/lib/i18n/translate";
import { useI18n } from "@/lib/i18n/context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormSelectField } from "@nayanjaiswal1/kit/ui/form-select-field";
import { retentionDays, retentionOptions, retentionValue } from "@/lib/orgs/retention";
import type { OrgRetention } from "@/lib/orgs/types";
import { saveRetentionAction } from "@/app/(app)/org/settings/data/actions";

const Schema = z.object({ history: z.string().min(1) });
type FormData = z.infer<typeof Schema>;

interface RetentionFormProps {
  retention: OrgRetention;
}

export function RetentionForm({ retention }: RetentionFormProps) {
  const { t, text } = useI18n();
  const form = useForm<FormData>({
    resolver: withLocalizedErrors(zodResolver(Schema), text),
    defaultValues: { history: retentionValue(retention.history_days) },
  });

  const save = async (data: FormData) => {
    const res = await saveRetentionAction({ history_days: retentionDays(data.history) });
    if (!res.ok) {
      toast.error(text(res.error ?? "Failed to save the retention setting."));
      return;
    }
    form.reset(data);
    toast.success(t("Retention setting saved."));
  };

  return (
    <Form {...form}>
      <form className="form-stack" onSubmit={form.handleSubmit(save)}>
        <FormSelectField
          control={form.control}
          description={t("Activity (XP) and proctoring events older than this are deleted every night. Scores, pass/fail results, enrollments and progress are never deleted. Deleted history cannot be recovered, so export first if you need it.")}
          label={t("Keep activity and attempt history for")}
          name="history"
          options={translateOptions(retentionOptions(retention.history_days), text)}
        />
        <div className="flex justify-end">
          <Button disabled={form.formState.isSubmitting || !form.formState.isDirty} type="submit">
            {form.formState.isSubmitting ? t("Saving…") : t("Save")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
