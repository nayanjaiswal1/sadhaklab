"use client";

import { useI18n } from "@/lib/i18n/context";
import { ReasonActionButton } from "@/components/shared/reason-action-button";
import { providerKind, type AiProvider, type AiScope } from "@/lib/ai-settings/types";
import { removeAiModelAction, removeAiProviderAction } from "@/lib/ai-settings/actions";
import { KeyForm } from "./key-form";
import { ModelForm } from "./model-form";
import { TestModelButton } from "./test-model-button";

const SUMMARY = "touch-target inline-flex cursor-pointer items-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground";

export function ProviderCard({ scope, provider }: { scope: AiScope; provider: AiProvider }) {
  const { rich, t } = useI18n();
  return (
    <article className="card-base">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate">{provider.name}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {rich("{label} · key ending {span}", { label: providerKind(provider.kind)?.label ?? provider.kind, span: <span key="span" className="font-mono">{provider.key_last4}</span> })}
          </p>
        </div>
        <ReasonActionButton
          action={removeAiProviderAction.bind(null, scope, provider.id)}
          description={t("Its key and models are deleted from this site. Past costs stay in the reports.")}
          destructive
          label={t("Remove")}
          successMessage={t("Provider removed.")}
          title={t("Remove {name}?", { name: provider.name })}
        />
      </div>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {provider.models.map((m) => (
          <li className="py-3" key={m.id}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="break-all font-mono text-sm">{m.model}</p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {t("${inputUsdPerMtok} in / ${outputUsdPerMtok} out per million tokens", { inputUsdPerMtok: m.input_usd_per_mtok, outputUsdPerMtok: m.output_usd_per_mtok })}
                </p>
              </div>
              <div className="flex gap-2">
                <TestModelButton scope={scope} modelId={m.id} name={m.model} />
                <ReasonActionButton
                  action={removeAiModelAction.bind(null, scope, m.id)}
                  description={t("Past costs stay in the reports.")}
                  label={t("Remove")}
                  successMessage={t("Model removed.")}
                  title={t("Remove {model}?", { model: m.model })}
                />
              </div>
            </div>
            <details>
              <summary className={SUMMARY}>{t("Change prices")}</summary>
              <ModelForm scope={scope} key={`${m.input_usd_per_mtok}/${m.output_usd_per_mtok}`} kind={provider.kind} model={m} providerId={provider.id} />
            </details>
          </li>
        ))}
      </ul>
      <details className="mt-2">
        <summary className={SUMMARY}>{t("Add a model")}</summary>
        <ModelForm scope={scope} kind={provider.kind} providerId={provider.id} />
      </details>
      <details>
        <summary className={SUMMARY}>{t("Replace the key")}</summary>
        <KeyForm scope={scope} providerId={provider.id} />
      </details>
    </article>
  );
}
