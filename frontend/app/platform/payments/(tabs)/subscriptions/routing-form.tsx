"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { FormSelectField } from "@nayanjaiswal1/kit/ui/form-select-field";
import { savePaymentRoutingAction } from "@/lib/subscriptions/actions";
import type { RoutingRule } from "@/lib/subscriptions/types";

const codes = (size: number, message: string) =>
  z.string().refine((v) => splitCodes(v).every((c) => c.length === size && /^[A-Z]+$/.test(c)), message);
const schema = z.object({
  rules: z.array(z.object({
    provider: z.string().min(1, "Choose a gateway"),
    countries: codes(2, "Use two-letter codes, like IN, US"),
    currencies: codes(3, "Use three-letter codes, like INR, USD"),
  })).max(50),
});
type FormData = z.infer<typeof schema>;

function splitCodes(value: string): string[] {
  return value.toUpperCase().split(/[\s,]+/).filter(Boolean);
}

export function RoutingForm({ gateways, rules }: { gateways: string[]; rules: RoutingRule[] }) {
  const { t, text } = useI18n();
  const form = useForm<FormData>({
    resolver: withLocalizedErrors(zodResolver(schema), text),
    defaultValues: { rules: rules.map((r) => ({ provider: r.provider, countries: r.countries.join(", "), currencies: r.currencies.join(", ") })) },
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "rules" });
  const options = [...new Set([...gateways, ...rules.map((r) => r.provider)])].map((g) => ({ value: g, label: g }));
  const onSubmit = form.handleSubmit(async (values) => {
    const { error } = await savePaymentRoutingAction(
      values.rules.map((r) => ({ provider: r.provider, countries: splitCodes(r.countries), currencies: splitCodes(r.currencies) })),
    );
    if (error) toast.error(text(error));
    else {
      form.reset(values);
      toast.success(t("Gateway rules saved."));
    }
  });
  return (
    <Form {...form}>
      <form noValidate className="flex flex-col gap-4" onSubmit={onSubmit}>
        {fields.length === 0 && <p className="text-sm text-muted-foreground">{t("No rules yet. The default gateway is used, and any other configured gateway is its backup.")}</p>}
        <ol className="flex flex-col gap-4">
          {fields.map((field, i) => (
            <li className="card-base grid items-start gap-4 p-4 sm:grid-cols-4" key={field.id}>
              <FormInputField control={form.control} label={t("Countries")} name={`rules.${i}.countries`} placeholder={t("Any")} />
              <FormInputField control={form.control} label={t("Currencies")} name={`rules.${i}.currencies`} placeholder={t("Any")} />
              <FormSelectField control={form.control} label={t("Gateway")} name={`rules.${i}.provider`} options={options} placeholder={t("Choose a gateway")} />
              <Button aria-label={t("Remove rule {number}", { number: i + 1 })} className="self-end justify-self-start" onClick={() => remove(i)} type="button" variant="outline">{t("Remove")}</Button>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => append({ provider: gateways[0] ?? "", countries: "", currencies: "" })} type="button" variant="outline">{t("Add rule")}</Button>
          <Button disabled={form.formState.isSubmitting || !form.formState.isDirty} type="submit">
            {form.formState.isSubmitting ? t("Saving…") : t("Save rules")}
          </Button>
        </div>
      </form>
    </Form>
  );
}
