"use client";

import { useEffect, useState, useTransition } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { toast } from "sonner";
import { guardRefresh, isActionPending, type ActionPhase } from "@/lib/refresh-guard";

export function useActionTransition(): readonly [boolean, (work: () => Promise<void>) => void] {
  const router = useRouter();
  const [transitioning, startTransition] = useTransition();
  const [phase, setPhase] = useState<ActionPhase>("idle");

  useEffect(
    () =>
      guardRefresh(phase, transitioning, () => {
        setPhase("released");
        router.refresh();
      }),
    [phase, transitioning, router],
  );

  function run(work: () => Promise<void>) {
    setPhase("working");
    startTransition(async () => {
      try {
        await work();
      } catch (err) {
        unstable_rethrow(err);
        toast.error("Something went wrong. Please try again.");
      } finally {
        setPhase("settling");
      }
    });
  }

  return [isActionPending(phase, transitioning), run];
}
