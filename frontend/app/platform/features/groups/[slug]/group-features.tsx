"use client";

import { withLocalizedErrors } from "@/lib/i18n/resolver";
import { useI18n } from "@/lib/i18n/context";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { z } from "zod";

import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormSelectField } from "@nayanjaiswal1/kit/ui/form-select-field";
import { FEATURE_META, type Feature } from "@/lib/features";
import type { FeatureGroup } from "@/lib/feature-groups";
import { setGroupFeatureAction } from "../actions";
import { RolloutForm } from "./rollout-form";

const addFeatureSchema = z.object({ key: z.string().min(1, "Pick a feature.") });
type AddFeatureInput = z.infer<typeof addFeatureSchema>;

interface GroupFeaturesProps {
  group: FeatureGroup;
  available: string[];
  heldElsewhere: string[];
}

interface PendingChange {
  key: string;
  assigned: boolean;
}

const labelOf = (key: string) => FEATURE_META[key as Feature]?.label ?? key;

function consequenceOf({ assigned }: PendingChange, releases: boolean) {
  if (assigned) return "People outside this feature's groups lose access to it straight away. Their data is kept.";
  if (releases) return "No other group holds it, so it is released to everyone.";
  return "Another group still holds it, so only this group's members are affected.";
}

export function GroupFeatures({ group, available, heldElsewhere }: GroupFeaturesProps) {
  const { t, text } = useI18n();
  const [change, setChange] = useState<PendingChange | null>(null);
  const [isPending, startTransition] = useTransition();
  const form = useForm<AddFeatureInput>({ resolver: withLocalizedErrors(zodResolver(addFeatureSchema), text), defaultValues: { key: "" } });
  const options = available.filter((key) => !group.features.includes(key)).map((key) => ({ value: key, label: text(labelOf(key)) }));
  const releases = change !== null && !change.assigned && !heldElsewhere.includes(change.key);

  function apply({ key, assigned }: PendingChange) {
    startTransition(async () => {
      const result = await setGroupFeatureAction(group.slug, key, assigned);
      if (result.ok) {
        toast.success(t("{key} updated.", { key: text(labelOf(key)) }));
        form.reset();
      } else {
        toast.error(text(result.error ?? "Couldn't update this feature."));
      }
      setChange(null);
    });
  }

  return (
    <>
      {group.features.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">{t("No features in preview.")}</p>
      ) : (
        <ul className="list-stack mt-4">
          {group.features.map((key) => (
            <li className="card-base flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between" key={key}>
              <div className="min-w-0">
                <p className="font-medium text-foreground">{text(labelOf(key))}</p>
                <p className="text-sm text-muted-foreground">{text(FEATURE_META[key as Feature]?.description)}</p>
              </div>
              <div className="flex shrink-0 items-end gap-2">
                <RolloutForm featureKey={key} featureLabel={labelOf(key)} rolloutPct={group.rollout[key] ?? 0} slug={group.slug} />
                <Button disabled={isPending} size="sm" variant="ghost" onClick={() => setChange({ key, assigned: false })}>
                  {t("Remove")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {options.length > 0 && (
        <Form {...form}>
          <form
            noValidate
            className="card-base mt-4 flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={form.handleSubmit(({ key }) => setChange({ key, assigned: true }))}
          >
            <div className="min-w-0 flex-1">
              <FormSelectField control={form.control} label={t("Feature")} name="key" options={options} placeholder={t("Pick a feature")} />
            </div>
            <Button disabled={isPending} type="submit">
              {t("Add to preview")}
            </Button>
          </form>
        </Form>
      )}

      <ConfirmDialog
        confirmLabel={change?.assigned ? t("Add to preview") : t("Remove")}
        description={change ? text(consequenceOf(change, releases)) : ""}
        destructive={releases}
        open={change !== null}
        pending={isPending}
        title={change ? (change.assigned ? t("Add {name}?", { name: text(labelOf(change.key)) }) : t("Remove {name}?", { name: text(labelOf(change.key)) })) : ""}
        onConfirm={() => change && apply(change)}
        onOpenChange={(open) => !open && setChange(null)}
      />
    </>
  );
}
