"use client";

import { useI18n } from "@/lib/i18n/context";
import { AddProviderForm } from "@/components/ai-settings/add-provider-form";
import { ProviderCard } from "@/components/ai-settings/provider-card";
import { TaskModelsForm } from "@/components/ai-settings/task-models-form";
import { modelOptions, type AiScope, type AiSettings } from "@/lib/ai-settings/types";

const UNSET_LABEL: Record<AiScope, string> = {
  site: "Server setting",
  org: "The site's AI",
  user: "Your organization's AI",
};

export function AiSettingsPanel({ scope, settings }: { scope: AiScope; settings: AiSettings }) {
  const { t, text } = useI18n();
  const { providers, tasks, fallback, usage_days } = settings;
  const showTasks = scope === "site" || providers.length > 0;
  return (
    <>
      {showTasks && (
        <section className="mb-8">
          <h2>{t("Which AI does which task")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("The backup answers when the main model fails, is overloaded or takes too long.")}
            {providers.length === 0 && <>{" "}{t("Add a provider below to choose from its models.")}</>}
            {fallback && !fallback.available && <>{" "}{t("The server setting has no key, so choose a model for Everything else.")}</>}
          </p>
          <div className="mt-3">
            <TaskModelsForm
              options={modelOptions(providers)}
              scope={scope}
              tasks={tasks}
              unsetLabel={fallback?.model ? `${UNSET_LABEL[scope]} (${fallback.model})` : text(UNSET_LABEL[scope])}
              usageDays={usage_days}
            />
          </div>
        </section>
      )}

      {providers.length > 0 && (
        <section className="mb-8">
          <h2>{t("Providers and models")}</h2>
          <div className="mt-3 flex flex-col gap-4">
            {providers.map((p) => (
              <ProviderCard key={p.id} provider={p} scope={scope} />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>{t("Add a provider")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("The key is tested with one small call, then stored encrypted. Only its last 4 characters are shown again.")}
          {scope !== "site" && providers.length === 0 && <>{" "}{t("Your first model is used for everything until you choose otherwise.")}</>}
        </p>
        <div className="mt-3">
          <AddProviderForm scope={scope} />
        </div>
      </section>
    </>
  );
}
