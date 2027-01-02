"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock } from "lucide-react";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { IconMessage } from "@nayanjaiswal1/kit/ui/icon-message";

export function CheckoutNotice() {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <output className="card-base flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <IconMessage icon={Clock} variant="plain">
        {t("We are waiting for the payment gateway to confirm your plan. This usually takes under a minute.")}
      </IconMessage>
      <Button disabled={pending} onClick={() => start(() => router.refresh())} size="sm" variant="outline">
        {pending ? t("Checking…") : t("Check again")}
      </Button>
    </output>
  );
}
