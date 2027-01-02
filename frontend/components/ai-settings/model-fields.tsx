"use client";

import { useI18n } from "@/lib/i18n/context";
import type { Control, FieldPath } from "react-hook-form";

import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import type { ModelValues } from "@/lib/ai-settings/schemas";

interface ModelFieldsProps<T extends ModelValues> {
  control: Control<T>;
  example?: string;
  pricingUrl?: string;
  pricesOnly?: boolean;
}

export function ModelFields<T extends ModelValues>({ control, example, pricingUrl, pricesOnly }: ModelFieldsProps<T>) {
  const { rich, t } = useI18n();
  return (
    <>
      <div className={pricesOnly ? "grid-responsive-2" : "grid gap-4 md:grid-cols-3"}>
        {!pricesOnly && (
          <FormInputField autoComplete="off" control={control} label={t("Model id")} name={"model" as FieldPath<T>} placeholder={example && t("e.g. {example}", { example })} spellCheck={false} />
        )}
        <FormInputField autoComplete="off" control={control} inputMode="decimal" label={t("Input price (USD per million tokens)")} name={"input_usd_per_mtok" as FieldPath<T>} />
        <FormInputField autoComplete="off" control={control} inputMode="decimal" label={t("Output price (USD per million tokens)")} name={"output_usd_per_mtok" as FieldPath<T>} />
      </div>
      {pricingUrl && (
        <p className="text-sm text-muted-foreground">
          {rich("Prices only affect the cost shown here. {a}", { a: <a key="a" className="underline hover:text-foreground" href={pricingUrl} rel="noreferrer" target="_blank">
            {t("See the provider's price list")}
          </a> })}
        </p>
      )}
    </>
  );
}
