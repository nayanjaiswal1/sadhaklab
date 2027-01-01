import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { AI_PRICE_MAX_USD, AI_PROVIDER_KIND_VALUES, type AiProbe } from "@/lib/ai-settings/types";
import type { ActionResult } from "@/lib/server/api";

const price = z
  .string()
  .trim()
  .refine((v) => v !== "" && Number(v) >= 0 && Number(v) <= AI_PRICE_MAX_USD, "Enter a price from 0 to 10,000.");

export const modelSchema = z.object({
  model: z.string().trim().regex(/^\S{1,120}$/, "Enter the model's id, without spaces."),
  input_usd_per_mtok: price,
  output_usd_per_mtok: price,
});
export type ModelValues = z.infer<typeof modelSchema>;

export const keySchema = z.object({
  api_key: z.string().trim().regex(/^\S{16,400}$/, "Paste the whole API key."),
});
export type KeyValues = z.infer<typeof keySchema>;

export const providerSchema = modelSchema.extend({
  ...keySchema.shape,
  kind: z.enum(AI_PROVIDER_KIND_VALUES, "Choose a provider."),
  name: z.string().trim().min(1, "Enter a name.").max(60, "Keep the name to 60 characters or fewer."),
});
export type ProviderValues = z.infer<typeof providerSchema>;

export function withPrices<T extends ModelValues>(values: T) {
  return { ...values, input_usd_per_mtok: Number(values.input_usd_per_mtok), output_usd_per_mtok: Number(values.output_usd_per_mtok) };
}

export function showSaveResult<T extends FieldValues>(form: UseFormReturn<T>, result: ActionResult<AiProbe>, saved: string): boolean {
  if (result.error || result.fieldErrors) {
    const fields = Object.entries(result.fieldErrors ?? {});
    for (const [name, message] of fields) form.setError(name as Path<T>, { message });
    if (fields.length === 0) toast.error(result.error);
    return false;
  }
  if (result.data && !result.data.ok) toast.warning(`${saved} The test call did not work: ${result.data.message}`);
  else toast.success(saved);
  return true;
}
