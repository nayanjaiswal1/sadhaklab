"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { addGroupMemberAction } from "../actions";

const addMemberSchema = z.object({ email: z.string().trim().email("Enter the person's email address.") });
type AddMemberInput = z.infer<typeof addMemberSchema>;

export function AddMemberForm({ slug }: { slug: string }) {
  const { t, text } = useI18n();
  const [isPending, startTransition] = useTransition();
  const form = useForm<AddMemberInput>({ resolver: withLocalizedErrors(zodResolver(addMemberSchema), text), defaultValues: { email: "" }, mode: "onTouched" });

  function add({ email }: AddMemberInput) {
    startTransition(async () => {
      const result = await addGroupMemberAction(slug, email);
      if (result.ok) {
        toast.success(t("Added to the group."));
        form.reset();
      } else if (result.fieldErrors?.email) {
        form.setError("email", { message: result.fieldErrors.email });
      } else {
        toast.error(text(result.error ?? "Couldn't add this person."));
      }
    });
  }

  return (
    <Form {...form}>
      <form noValidate className="card-base flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={form.handleSubmit(add)}>
        <div className="min-w-0 flex-1">
          <FormInputField
            control={form.control}
            description={t("The account must already exist and have a verified email.")}
            label={t("Email")}
            name="email"
            placeholder="name@example.com"
            spellCheck={false}
            type="email"
          />
        </div>
        <Button disabled={isPending} type="submit">
          {t("Add member")}
        </Button>
      </form>
    </Form>
  );
}
