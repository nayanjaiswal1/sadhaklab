"use client";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { useState, useTransition, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { Switch } from "@nayanjaiswal1/kit/ui/switch";
import { FEATURE_META, type Feature } from "@/lib/features";
import { setOrgFeatureFlagAction, clearOrgFeatureFlagAction } from "@/app/platform/features/[id]/actions";

export interface OrgFeatureFlagData {
  key: Feature;
  enabled: boolean;
  overridden: boolean;
  default: boolean;
}

interface Props {
  orgId: string;
  flag: OrgFeatureFlagData;
  /** Preview control, for features that can be limited to a group. */
  preview?: ReactNode;
}

export function OrgFeatureFlagRow({ orgId, flag, preview }: Props) {
  const [enabled, setEnabled] = useState(flag.enabled);
  const [overridden, setOverridden] = useState(flag.overridden);
  const [isPending, startTransition] = useTransition();
  const meta = FEATURE_META[flag.key];

  function handleToggle(next: boolean) {
    const prev = enabled;
    setEnabled(next);
    startTransition(async () => {
      const result = await setOrgFeatureFlagAction(orgId, flag.key, next);
      if (result.error) {
        setEnabled(prev);
        toast.error(result.error);
        return;
      }
      setOverridden(true);
      toast.success(`${meta.label} ${next ? "enabled" : "disabled"} for this organization.`);
    });
  }

  function handleReset() {
    startTransition(async () => {
      const result = await clearOrgFeatureFlagAction(orgId, flag.key);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      setEnabled(flag.default);
      setOverridden(false);
      toast.success(`${meta.label} reset to default.`);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-4 py-4 border-b border-border last:border-0">
      <div className="w-full min-w-0 sm:w-auto sm:flex-1">
        <p className="text-sm font-medium text-foreground">{meta.label}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{meta.description}</p>
      </div>
      {preview}
      {overridden && (
        <>
          <Badge variant="secondary">Overridden</Badge>
          <Button className="text-xs text-primary hover:underline disabled:opacity-50 disabled:pointer-events-none"
            disabled={isPending}
            type="button"
            variant="unstyled"
            onClick={handleReset}
          >
            Reset
          </Button>
        </>
      )}
      <Switch
        aria-label={`Toggle ${meta.label} for this organization`}
        checked={enabled}
        disabled={isPending}
        onCheckedChange={handleToggle}
      />
    </div>
  );
}
