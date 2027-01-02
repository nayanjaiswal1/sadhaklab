"use client";

import { useI18n } from "@/lib/i18n/context";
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
  const { t, text } = useI18n();
  const [target, setTarget] = useState<FeatureGroup | null>(null);
  const [isPending, startTransition] = useTransition();
  const holding = groups.filter((g) => g.features.includes(featureKey));

  if (holding.length > 0) {
    return holding.map((g) => (
      <Link href={ROUTES.platformFeatureGroup(g.slug)} key={g.slug}>
        <Badge variant="outline">
          {g.rollout[featureKey] ? t("{name} only + {pct}%", { name: g.name, pct: g.rollout[featureKey] }) : t("{name} only", { name: g.name })}
        </Badge>
      </Link>
    ));
  }

  function apply(group: FeatureGroup) {
    startTransition(async () => {
      const result = await setGroupFeatureAction(group.slug, featureKey, true);
      if (result.ok) toast.success(t("{featureLabel} is now limited to {name}.", { featureLabel, name: group.name }));
      else toast.error(text(result.error ?? "Couldn't update this feature."));
      setTarget(null);
    });
  }

  return (
    <>
      <Select value="" onValueChange={(slug) => setTarget(groups.find((g) => g.slug === slug) ?? null)}>
        <SelectTrigger aria-label={t("Who gets {featureLabel}", { featureLabel })} className="w-36" disabled={isPending}>
          <SelectValue placeholder={t("Everyone")} />
        </SelectTrigger>
        <SelectContent>
          {groups.map((g) => (
            <SelectItem key={g.slug} value={g.slug}>
              {t("{name} only", { name: g.name })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ConfirmDialog
        confirmLabel={t("Limit to group")}
        description={t("Everyone outside the group loses access straight away, in every organization. Their data is kept.")}
        open={target !== null}
        pending={isPending}
        title={t("Limit {featureLabel} to {name}?", { featureLabel, name: target?.name ?? "" })}
        onConfirm={() => target && apply(target)}
        onOpenChange={(open) => !open && setTarget(null)}
      />
    </>
  );
}
