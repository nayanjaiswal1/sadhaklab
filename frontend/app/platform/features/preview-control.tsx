"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select";
import type { FeatureGroup } from "@/lib/feature-groups";
import ROUTES from "@/lib/routes";
import { setGroupFeatureAction } from "./groups/actions";

interface Props {
  featureKey: string;
  featureLabel: string;
  groups: FeatureGroup[];
}

/** Who gets a previewable feature: everyone, or the groups holding it (rollout and removal live on the group page). */
export function PreviewControl({ featureKey, featureLabel, groups }: Props) {
  const [target, setTarget] = useState<FeatureGroup | null>(null);
  const [isPending, startTransition] = useTransition();
  const holding = groups.filter((g) => g.features.includes(featureKey));

  if (holding.length > 0) {
    return holding.map((g) => (
      <Link href={ROUTES.platformFeatureGroup(g.slug)} key={g.slug}>
        <Badge variant="outline">
          {g.name} only{g.rollout[featureKey] ? ` + ${g.rollout[featureKey]}%` : ""}
        </Badge>
      </Link>
    ));
  }

  function apply(group: FeatureGroup) {
    startTransition(async () => {
      const result = await setGroupFeatureAction(group.slug, featureKey, true);
      if (result.ok) toast.success(`${featureLabel} is now limited to ${group.name}.`);
      else toast.error(result.error ?? "Couldn't update this feature.");
      setTarget(null);
    });
  }

  return (
    <>
      <Select value="" onValueChange={(slug) => setTarget(groups.find((g) => g.slug === slug) ?? null)}>
        <SelectTrigger aria-label={`Who gets ${featureLabel}`} className="w-36" disabled={isPending}>
          <SelectValue placeholder="Everyone" />
        </SelectTrigger>
        <SelectContent>
          {groups.map((g) => (
            <SelectItem key={g.slug} value={g.slug}>
              {g.name} only
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ConfirmDialog
        confirmLabel="Limit to group"
        description="Everyone outside the group loses access straight away, in every organization. Their data is kept."
        open={target !== null}
        pending={isPending}
        title={`Limit ${featureLabel} to ${target?.name ?? ""}?`}
        onConfirm={() => target && apply(target)}
        onOpenChange={(open) => !open && setTarget(null)}
      />
    </>
  );
}
