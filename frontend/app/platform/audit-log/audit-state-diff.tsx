"use client";

import { useI18n } from "@/lib/i18n/context";
interface AuditStateDiffProps {
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
}

function StateBlock({ label, state }: { label: string; state: Record<string, unknown> }) {
  return (
    <div className="min-w-0 flex-1">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-2 font-mono text-xs text-foreground">
        {JSON.stringify(state, null, 2)}
      </pre>
    </div>
  );
}

export function AuditStateDiff({ before, after }: AuditStateDiffProps) {
  const { t } = useI18n();
  if (!before && !after) return null;
  return (
    <details>
      <summary className="w-fit cursor-pointer py-3 text-xs text-muted-foreground lg:py-1">{t("Details")}</summary>
      <div className="mt-2 flex flex-col gap-3 sm:flex-row">
        {before && <StateBlock label={t("Before")} state={before} />}
        {after && <StateBlock label={t("After")} state={after} />}
      </div>
    </details>
  );
}
