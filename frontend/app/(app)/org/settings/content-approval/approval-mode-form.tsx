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
import { CONTENT_APPROVAL, CONTENT_APPROVAL_OPTIONS, type ContentApprovalMode } from "@/lib/content-approval";
import { saveContentApprovalAction } from "@/app/(app)/org/settings/content-approval/actions";

const Schema = z.object({
  content_approval: z.enum([CONTENT_APPROVAL.REQUIRED, CONTENT_APPROVAL.OFF]),
});
type FormData = z.infer<typeof Schema>;

interface ApprovalModeFormProps {
  mode: ContentApprovalMode;
}

export function ApprovalModeForm({ mode }: ApprovalModeFormProps) {
  const { t, text } = useI18n();
  const form = useForm<FormData>({
    resolver: withLocalizedErrors(zodResolver(Schema), text),
    defaultValues: { content_approval: mode },
  });

  const onSubmit = async (data: FormData) => {
    const res = await saveContentApprovalAction(data.content_approval);
    if (!res.ok) {
      toast.error(text(res.error ?? "Couldn't save the approval setting."));
      return;
    }
    toast.success(t("Content approval setting saved."));
  };

  return (
    <Form {...form}>
      <form className="form-stack" onSubmit={form.handleSubmit(onSubmit)}>
        <FormSelectField
          control={form.control}
          description={t("Imported courses need an admin's approval before learners can be served the new version. Changing this only affects versions activated afterwards.")}
          label={t("Imported course approval")}
          name="content_approval"
          options={translateOptions(CONTENT_APPROVAL_OPTIONS, text)}
        />
        <div className="flex justify-end">
          <Button disabled={form.formState.isSubmitting} type="submit">
            {form.formState.isSubmitting ? t("Saving…") : t("Save")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
