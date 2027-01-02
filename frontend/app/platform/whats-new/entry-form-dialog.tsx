"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { translateOptions } from "@/lib/i18n/translate";
import { useI18n } from "@/lib/i18n/context";
import { parseAsString, useQueryState } from "nuqs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nayanjaiswal1/kit/ui/dialog";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { FormSelectField } from "@nayanjaiswal1/kit/ui/form-select-field";
import { FormSwitchField } from "@nayanjaiswal1/kit/ui/form-switch-field";
import { FormTextareaField } from "@nayanjaiswal1/kit/ui/form-textarea-field";
import { WHATS_NEW_ICON, WHATS_NEW_ICON_OPTIONS } from "@/lib/constants";
import type { WhatsNewEntry } from "@/lib/whats-new";
import { createWhatsNewEntryAction, updateWhatsNewEntryAction } from "./actions";

const Schema = z.object({
  title: z.string().trim().min(1, "Required").max(120),
  description: z.string().trim().min(1, "Required").max(500),
  icon: z.string().min(1, "Required"),
  cta_label: z.string().trim().min(1, "Required").max(40),
  cta_href: z
    .string()
    .trim()
    .min(1, "Required")
    .refine((v) => (v.startsWith("/") && !v.startsWith("//")) || /^https?:\/\/[^/\s]+/i.test(v), "Use a path starting with / or a full https:// link"),
  published: z.boolean(),
});
type FormData = z.infer<typeof Schema>;

const EMPTY_VALUES: FormData = {
  title: "",
  description: "",
  icon: WHATS_NEW_ICON.MEGAPHONE,
  cta_label: "",
  cta_href: "",
  published: false,
};

function toFormValues(entry: WhatsNewEntry): FormData {
  return {
    title: entry.title,
    description: entry.description,
    icon: entry.icon,
    cta_label: entry.cta_label,
    cta_href: entry.cta_href,
    published: entry.published,
  };
}

interface EntryFormDialogProps {
  entry?: WhatsNewEntry;
}

export function EntryFormDialog({ entry }: EntryFormDialogProps) {
  const { t, text } = useI18n();
  const openKey = entry?.id ?? "new";
  const [openId, setOpenId] = useQueryState("entry", parseAsString);
  const isOpen = openId === openKey;

  const form = useForm<FormData>({
    resolver: withLocalizedErrors(zodResolver(Schema), text),
    defaultValues: entry ? toFormValues(entry) : EMPTY_VALUES,
  });

  const onSubmit = async (data: FormData) => {
    const result = entry
      ? await updateWhatsNewEntryAction(entry.id, data)
      : await createWhatsNewEntryAction(data);
    if (result.error) {
      toast.error(text(result.error));
      return;
    }
    toast.success(entry ? t("Entry updated.") : t("Entry created."));
    void setOpenId(null);
    if (!entry) form.reset(EMPTY_VALUES);
  };

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        if (!next) {
          void setOpenId(null);
          return;
        }
        form.reset(entry ? toFormValues(entry) : EMPTY_VALUES);
        void setOpenId(openKey);
      }}
    >
      <DialogTrigger asChild>
        <Button size={entry ? "sm" : "default"} variant={entry ? "outline" : "default"}>
          {entry ? t("Edit") : t("New entry")}
        </Button>
      </DialogTrigger>
      <DialogContent className="modal-responsive">
        <DialogHeader>
          <DialogTitle>{entry ? t("Edit \"{title}\"", { title: entry.title }) : t("New entry")}</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="form-stack" onSubmit={form.handleSubmit(onSubmit)}>
            <FormInputField control={form.control} label={t("Title")} name="title" placeholder={t("Diary now tracks its own tasks")} />
            <FormTextareaField control={form.control} label={t("Description")} name="description" rows={3} />
            <FormSelectField control={form.control} label={t("Icon")} name="icon" options={translateOptions(WHATS_NEW_ICON_OPTIONS, text)} />
            <div className="stack-sm">
              <FormInputField control={form.control} label={t("Button text")} name="cta_label" placeholder={t("Open diary")} />
              <FormInputField control={form.control} label={t("Button link")} name="cta_href" placeholder="/diary" />
            </div>
            <FormSwitchField
              control={form.control}
              description={t("Off keeps this as a draft, hidden from What's new until switched on.")}
              label={t("Published")}
              name="published"
            />

            <Button disabled={form.formState.isSubmitting} type="submit">
              {form.formState.isSubmitting ? t("Saving…") : t("Save")}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
