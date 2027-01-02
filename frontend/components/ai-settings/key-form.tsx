"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { replaceAiKeyAction } from "@/lib/ai-settings/actions";
import { keySchema, showSaveResult, type KeyValues } from "@/lib/ai-settings/schemas";
import type { AiScope } from "@/lib/ai-settings/types";

export function KeyForm({ scope, providerId }: { scope: AiScope; providerId: string }) {
  const { t, text } = useI18n();
  const form = useForm<KeyValues>({ resolver: withLocalizedErrors(zodResolver(keySchema), text), defaultValues: { api_key: "" } });
  const onSubmit = form.handleSubmit(async ({ api_key }) => {
    if (showSaveResult(form, await replaceAiKeyAction(scope, providerId, api_key), t("Key replaced."))) form.reset();
  });

  return (
    <Form {...form}>
      <form noValidate className="form-stack mt-3" method="post" onSubmit={onSubmit}>
        <FormInputField autoComplete="new-password" control={form.control} label={t("New API key")} name="api_key" type="password" />
        <Button className="self-start" disabled={form.formState.isSubmitting} size="sm" type="submit">
          {form.formState.isSubmitting ? t("Testing the key…") : t("Test and replace")}
        </Button>
      </form>
    </Form>
  );
}
