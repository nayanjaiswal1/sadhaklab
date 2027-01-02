"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { importLabsetAction } from "./actions";

export function ImportLabsetButton() {
  const { t, text } = useI18n();
  const [pending, startTransition] = useTransition();

  const onClick = () =>
    startTransition(async () => {
      const { result, error } = await importLabsetAction();
      if (error || !result) {
        toast.error(text(error ?? "Labset import failed."));
        return;
      }
      toast.success(t("{recipes} labs checked, {published} newly published.", { recipes: result.recipes, published: result.published }));
    });

  return (
    <Button className="self-start" disabled={pending} onClick={onClick}>
      {pending ? t("Importing…") : t("Import published labset")}
    </Button>
  );
}
