"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { AccessGate } from "@/components/shared/access-gate";
import { FEATURES } from "@/lib/features";
import { Button } from "@nayanjaiswal1/kit/ui/button";

export function DesignBoardUnavailable() {
  const router = useRouter();
  const [isRetrying, startRetry] = useTransition();

  return (
    <AccessGate feature={FEATURES.SYSTEM_DESIGN}>
      <output className="card-base flex min-h-48 flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-muted-foreground">The whiteboard didn&apos;t load. Your saved boards are not affected.</p>
        <Button disabled={isRetrying} size="sm" variant="outline" onClick={() => startRetry(() => router.refresh())}>
          {isRetrying ? "Trying again…" : "Try again"}
        </Button>
      </output>
    </AccessGate>
  );
}
