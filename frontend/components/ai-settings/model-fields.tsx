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
  return (
    <>
      <div className={pricesOnly ? "grid-responsive-2" : "grid gap-4 md:grid-cols-3"}>
        {!pricesOnly && (
          <FormInputField autoComplete="off" control={control} label="Model id" name={"model" as FieldPath<T>} placeholder={example && `e.g. ${example}`} spellCheck={false} />
        )}
        <FormInputField autoComplete="off" control={control} inputMode="decimal" label="Input price (USD per million tokens)" name={"input_usd_per_mtok" as FieldPath<T>} />
        <FormInputField autoComplete="off" control={control} inputMode="decimal" label="Output price (USD per million tokens)" name={"output_usd_per_mtok" as FieldPath<T>} />
      </div>
      {pricingUrl && (
        <p className="text-sm text-muted-foreground">
          Prices only affect the cost shown here.{" "}
          <a className="underline hover:text-foreground" href={pricingUrl} rel="noreferrer" target="_blank">
            See the provider&apos;s price list
          </a>
        </p>
      )}
    </>
  );
}
