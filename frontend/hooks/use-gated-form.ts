"use client";

import { useActionState } from "react";
import { toast } from "sonner";

import { GATED_MESSAGES, type GatedState } from "@/lib/change-requests";

export function useGatedForm(submit: (formData: FormData) => Promise<GatedState>, applied: string = GATED_MESSAGES.applied) {
  return useActionState<GatedState, FormData>(async (_prev, formData) => {
    const next = await submit(formData);
    if (next.outcome === "applied") toast.success(applied);
    else if (next.outcome === "pending") toast.success(GATED_MESSAGES.pending);
    else if (next.outcome === "duplicate") toast.info(GATED_MESSAGES.duplicate);
    return next;
  }, {});
}
