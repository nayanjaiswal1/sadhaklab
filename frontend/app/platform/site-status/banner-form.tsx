"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { translateOptions } from "@/lib/i18n/translate";
import { inputToIso, isoToInput } from "@/lib/i18n/zoned";
import { useI18n } from "@/lib/i18n/context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form, FormField, FormItem, FormMessage } from "@nayanjaiswal1/kit/ui/form";
import { FormDateField } from "@/components/shared/date-input";
import { Segmented } from "@nayanjaiswal1/kit/ui/segmented";
import { FormSwitchField } from "@nayanjaiswal1/kit/ui/form-switch-field";
import { FormTextareaField } from "@nayanjaiswal1/kit/ui/form-textarea-field";
import { BANNER_MESSAGE_MAX, BANNER_SEVERITY_OPTIONS, type AdminBanner } from "@/lib/site-status";
import { clearSiteBannerAction, saveSiteBannerAction } from "./actions";

const Schema = z
  .object({
    message: z.string().trim().min(1, "Required").max(BANNER_MESSAGE_MAX),
    severity: z.enum(["info", "warn", "critical"]),
    starts_at: z.string(),
    ends_at: z.string(),
    dismissible: z.boolean(),
  })
  .refine((v) => !v.starts_at || !v.ends_at || new Date(v.ends_at) > new Date(v.starts_at), {
    path: ["ends_at"],
    message: "Must be after the start time",
  });
type FormData = z.infer<typeof Schema>;

const EMPTY: FormData = { message: "", severity: "info", starts_at: "", ends_at: "", dismissible: true };

function toFormValues(b: AdminBanner | null, timeZone: string | undefined): FormData {
  if (!b) return EMPTY;
  return { ...b, starts_at: (b.starts_at ? isoToInput(b.starts_at, timeZone) : ""), ends_at: (b.ends_at ? isoToInput(b.ends_at, timeZone) : "") };
}

function toPayload(v: FormData, timeZone: string | undefined): AdminBanner {
  return {
    ...v,
    starts_at: v.starts_at ? inputToIso(v.starts_at, timeZone) : null,
    ends_at: v.ends_at ? inputToIso(v.ends_at, timeZone) : null,
  };
}

interface BannerFormProps {
  banner: AdminBanner | null;
}

export function BannerForm({ banner }: BannerFormProps) {
  const { t, text, timeZone } = useI18n();
  const form = useForm<FormData>({ resolver: withLocalizedErrors(zodResolver(Schema), text), defaultValues: toFormValues(banner, timeZone) });

  const onSubmit = async (data: FormData) => {
    const result = await saveSiteBannerAction(toPayload(data, timeZone));
    if (result.error) {
      toast.error(text(result.error));
      return;
    }
    toast.success(t("Banner saved."));
  };

  const onClear = async () => {
    const result = await clearSiteBannerAction();
    if (result.error) {
      toast.error(text(result.error));
      return;
    }
    form.reset(EMPTY);
    toast.success(t("Banner removed."));
  };

  return (
    <div className="card-base">
      <h2 className="section-title">{t("Site banner")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("Shown above every page, signed in or not, while it is inside its window. Saving it again shows it to people who dismissed it.")}
      </p>
      <Form {...form}>
        <form className="form-stack mt-4" onSubmit={form.handleSubmit(onSubmit)}>
          <FormTextareaField control={form.control} label={t("Message")} maxLength={BANNER_MESSAGE_MAX} name="message" rows={3} />
          <FormField
            control={form.control}
            name="severity"
            render={({ field }) => (
              <FormItem>
                <p className="text-sm font-medium">{t("Severity")}</p>
                <Segmented ariaLabel={t("Severity")} options={translateOptions(BANNER_SEVERITY_OPTIONS, text)} showLabels value={field.value} onChange={field.onChange} />
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormDateField type="datetime-local" control={form.control} description={t("Empty: shown right away.")} label={t("Starts")} name="starts_at" />
            <FormDateField type="datetime-local" control={form.control} description={t("Empty: stays until you remove it.")} label={t("Ends")} name="ends_at" />
          </div>
          <FormSwitchField control={form.control} description={t("Off keeps it on screen until the end time.")} label={t("Visitors can dismiss it")} name="dismissible" />
          <div className="flex flex-wrap gap-2">
            <Button disabled={form.formState.isSubmitting} type="submit">
              {form.formState.isSubmitting ? t("Saving…") : t("Save banner")}
            </Button>
            {banner && (
              <Button disabled={form.formState.isSubmitting} type="button" variant="outline" onClick={onClear}>
                {t("Remove banner")}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </div>
  );
}
