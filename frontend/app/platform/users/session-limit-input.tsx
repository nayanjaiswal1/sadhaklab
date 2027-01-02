"use client";

import { useI18n } from "@/lib/i18n/context";
import { useRef, useTransition } from "react";
import { toast } from "sonner";

import { Input } from "@nayanjaiswal1/kit/ui/input";
import { SESSION_LIMIT_MAX, SESSION_LIMIT_MIN, parseSessionLimit } from "@/lib/platform-users";
import { setUserSessionLimitAction } from "./actions";

interface SessionLimitInputProps {
  userId: string;
  userName: string;
  override: number | null;
}

export function SessionLimitInput({ userId, userName, override }: SessionLimitInputProps) {
  const { t, text } = useI18n();
  const [isPending, startTransition] = useTransition();
  const saved = useRef(override);

  function save(input: HTMLInputElement) {
    const next = parseSessionLimit(input.value);
    const reset = () => {
      input.value = saved.current?.toString() ?? "";
    };
    if (next === undefined || input.validity.badInput) {
      reset();
      toast.error(t("Enter a whole number from {SESSIONLIMITMIN} to {SESSIONLIMITMAX}, or leave it blank.", { SESSIONLIMITMIN: SESSION_LIMIT_MIN, SESSIONLIMITMAX: SESSION_LIMIT_MAX }));
      return;
    }
    if (next === saved.current) return;
    startTransition(async () => {
      const result = await setUserSessionLimitAction(userId, next);
      if (result.error) {
        reset();
        toast.error(text(result.error));
        return;
      }
      saved.current = next;
      toast.success(t("Device limit updated. It applies from their next sign-in."));
    });
  }

  return (
    <Input
      aria-label={t("Device limit for {userName}", { userName })}
      className="w-28"
      defaultValue={override ?? ""}
      inputMode="numeric"
      max={SESSION_LIMIT_MAX}
      min={SESSION_LIMIT_MIN}
      onBlur={(e) => save(e.currentTarget)}
      placeholder={t("Default")}
      title={t("Leave blank to use the plan's device limit")}
      readOnly={isPending}
      type="number"
    />
  );
}
