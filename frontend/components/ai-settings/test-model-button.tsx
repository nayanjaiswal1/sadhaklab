"use client";

import { useI18n } from "@/lib/i18n/context";
import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { testAiModelAction } from "@/lib/ai-settings/actions";
import type { AiScope } from "@/lib/ai-settings/types";

export function TestModelButton({ scope, modelId, name }: { scope: AiScope; modelId: string; name: string }) {
  const { t, text } = useI18n();
  const [pending, startTransition] = useTransition();
  const test = () =>
    startTransition(async () => {
      const { data, error } = await testAiModelAction(scope, modelId);
      if (!data) toast.error(text(error ?? "The test could not run."));
      else if (data.ok) toast.success(t("{name} answered in {seconds} seconds.", { name, seconds: (data.latency_ms / 1000).toFixed(1) }));
      else toast.error(`${name}: ${data.message}`);
    });

  return (
    <Button aria-label={t("Test {name}", { name })} disabled={pending} onClick={test} size="sm" variant="outline">
      {pending ? t("Testing…") : t("Test")}
    </Button>
  );
}
