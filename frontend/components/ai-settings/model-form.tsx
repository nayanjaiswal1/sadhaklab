"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { providerKind, type AiModel, type AiScope } from "@/lib/ai-settings/types";
import { addAiModelAction, setAiPricesAction } from "@/lib/ai-settings/actions";
import { ModelFields } from "./model-fields";
import { modelSchema, showSaveResult, withPrices, type ModelValues } from "@/lib/ai-settings/schemas";

const EMPTY: ModelValues = { model: "", input_usd_per_mtok: "", output_usd_per_mtok: "" };

export function ModelForm({ scope, kind, providerId, model }: { scope: AiScope; kind: string; providerId: string; model?: AiModel }) {
  const { t, text } = useI18n();
  const info = providerKind(kind);
  const form = useForm<ModelValues>({
    resolver: withLocalizedErrors(zodResolver(modelSchema), text),
    defaultValues: model
      ? { model: model.model, input_usd_per_mtok: String(model.input_usd_per_mtok), output_usd_per_mtok: String(model.output_usd_per_mtok) }
      : EMPTY,
  });
  const onSubmit = form.handleSubmit(async (values) => {
    const input = withPrices(values);
    if (model) showSaveResult(form, await setAiPricesAction(scope, model.id, input), t("Prices saved."));
    else if (showSaveResult(form, await addAiModelAction(scope, providerId, input), t("Model added."))) form.reset(EMPTY);
  });

  return (
    <Form {...form}>
      <form noValidate className="form-stack mt-3" onSubmit={onSubmit}>
        <ModelFields control={form.control} example={info?.example} pricesOnly={Boolean(model)} pricingUrl={info?.pricing} />
        <Button className="self-start" disabled={form.formState.isSubmitting} size="sm" type="submit">
          {form.formState.isSubmitting ? t("Saving…") : model ? t("Save prices") : t("Test and add")}
        </Button>
      </form>
    </Form>
  );
}
