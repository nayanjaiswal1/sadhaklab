"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { FormSelectField } from "@nayanjaiswal1/kit/ui/form-select-field";
import { AI_PROVIDER_KINDS, providerKind, type AiScope } from "@/lib/ai-settings/types";
import { addAiProviderAction } from "@/lib/ai-settings/actions";
import { ModelFields } from "./model-fields";
import { providerSchema, showSaveResult, withPrices, type ProviderValues } from "@/lib/ai-settings/schemas";

const EMPTY: ProviderValues = { kind: "gemini", name: "", api_key: "", model: "", input_usd_per_mtok: "", output_usd_per_mtok: "" };

export function AddProviderForm({ scope }: { scope: AiScope }) {
  const { t, text } = useI18n();
  const form = useForm<ProviderValues>({ resolver: withLocalizedErrors(zodResolver(providerSchema), text), defaultValues: EMPTY });
  const kind = providerKind(useWatch({ control: form.control, name: "kind" }));

  const onSubmit = form.handleSubmit(async (values) => {
    if (showSaveResult(form, await addAiProviderAction(scope, withPrices(values)), t("Provider added."))) form.reset(EMPTY);
  });

  return (
    <Form {...form}>
      <form noValidate className="card-base form-stack" method="post" onSubmit={onSubmit}>
        <div className="grid gap-4 md:grid-cols-3">
          <FormSelectField control={form.control} label={t("Provider")} name="kind" options={AI_PROVIDER_KINDS} />
          <FormInputField autoComplete="off" control={form.control} label={t("Name")} name="name" placeholder={t("e.g. Gemini free tier")} />
          <FormInputField autoComplete="new-password" control={form.control} label={t("API key")} name="api_key" type="password" />
        </div>
        <ModelFields control={form.control} example={kind?.example} pricingUrl={kind?.pricing} />
        <Button className="self-start" disabled={form.formState.isSubmitting} type="submit">
          {form.formState.isSubmitting ? t("Testing the key…") : t("Test and add")}
        </Button>
      </form>
    </Form>
  );
}
