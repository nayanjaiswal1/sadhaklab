"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { useQueryState } from "nuqs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@nayanjaiswal1/kit/ui/dialog";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { setMemberTitleAction } from "@/app/(app)/users/actions";

const titleSchema = z.object({
  title: z.string().trim().max(100, "Keep the title to 100 characters or fewer."),
});

type TitleInput = z.infer<typeof titleSchema>;

interface Props {
  orgId: string;
  memberId: string;
  userId: string;
  userName: string;
  title: string | null;
}

export function MemberTitleDialog({ orgId, memberId, userId, userName, title }: Props) {
  const { t, text } = useI18n();
  const [openId, setOpenId] = useQueryState("editTitle");
  const [isPending, startTransition] = useTransition();
  const form = useForm<TitleInput>({
    resolver: withLocalizedErrors(zodResolver(titleSchema), text),
    values: { title: title ?? "" },
  });

  function onSubmit(values: TitleInput) {
    startTransition(async () => {
      const result = await setMemberTitleAction(orgId, memberId, values.title);
      if (!result.ok) {
        toast.error(text(result.error));
        return;
      }
      toast.success(values.title ? t("{userName}'s title saved.", { userName }) : t("{userName}'s title cleared.", { userName }));
      void setOpenId(null);
    });
  }

  return (
    <Dialog open={openId === userId} onOpenChange={(next) => void setOpenId(next ? userId : null)}>
      <DialogContent className="modal-responsive">
        <DialogHeader>
          <DialogTitle>{t("Title for {userName}", { userName })}</DialogTitle>
          <DialogDescription>
            {t("A label shown next to their name, such as \"Head of Data\". It does not change what they can do; roles do that.")}
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form className="form-stack" onSubmit={form.handleSubmit(onSubmit)}>
            <FormInputField
              control={form.control}
              disabled={isPending}
              label={t("Title")}
              name="title"
              placeholder={t("Leave empty to clear")}
            />
            <DialogFooter>
              <Button disabled={isPending} type="submit">
                {t("Save title")}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
