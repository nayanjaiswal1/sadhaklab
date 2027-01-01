"use client";

import { useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { testAiModelAction } from "@/lib/ai-settings/actions";
import type { AiScope } from "@/lib/ai-settings/types";

export function TestModelButton({ scope, modelId, name }: { scope: AiScope; modelId: string; name: string }) {
  const [pending, startTransition] = useTransition();
  const test = () =>
    startTransition(async () => {
      const { data, error } = await testAiModelAction(scope, modelId);
      if (!data) toast.error(error ?? "The test could not run.");
      else if (data.ok) toast.success(`${name} answered in ${(data.latency_ms / 1000).toFixed(1)} seconds.`);
      else toast.error(`${name}: ${data.message}`);
    });

  return (
    <Button aria-label={`Test ${name}`} disabled={pending} onClick={test} size="sm" variant="outline">
      {pending ? "Testing…" : "Test"}
    </Button>
  );
}
