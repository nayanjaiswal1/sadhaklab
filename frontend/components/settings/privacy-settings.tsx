"use client";

import { toast } from "sonner";
import { Download, Trash2 } from "lucide-react";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { StepUpDialog } from "@/components/settings/step-up-dialog";
import { exportMyDataAction, deleteMyAccountAction } from "@/app/(app)/settings/privacy/actions";
import type { StepUp, StepUpFactors } from "@/lib/auth/step-up";
import { useI18n } from "@/lib/i18n/context";

function downloadJson(data: Record<string, unknown>) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "mindforge-data-export.json";
  link.click();
  URL.revokeObjectURL(url);
}

interface PrivacySettingsProps {
  factors: StepUpFactors;
}

export function PrivacySettings({ factors }: PrivacySettingsProps) {
  const { t, text } = useI18n();

  async function handleExport(stepUp: StepUp) {
    const result = await exportMyDataAction(stepUp);
    if (result.error || !result.data) {
      toast.error(text(result.error ?? "Could not export your data."));
      return false;
    }
    downloadJson(result.data);
    return true;
  }

  async function handleDelete(stepUp: StepUp) {
    const result = await deleteMyAccountAction(stepUp);
    if (result?.error) toast.error(text(result.error));
    return false;
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="export-heading" className="card-base space-y-4">
        <div>
          <h2 className="section-title" id="export-heading">
            {t("Export your data")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("Download a copy of your profile, purchases, and activity as a JSON file.")}
          </p>
        </div>
        <StepUpDialog
          confirmLabel={t("Download my data")}
          description={t("Your export contains personal data, so confirm your identity before downloading it.")}
          factors={factors}
          title={t("Confirm it's you")}
          trigger={
            <Button size="sm">
              <Download aria-hidden className="h-4 w-4" />
              {t("Download my data")}
            </Button>
          }
          onConfirm={handleExport}
        />
      </section>

      <section aria-labelledby="delete-heading" className="card-base space-y-4 border-destructive/30">
        <div>
          <h2 className="section-title" id="delete-heading">
            {t("Delete your account")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t("Permanently anonymizes your profile and signs you out of every device. This cannot be undone.")}
          </p>
        </div>
        <StepUpDialog
          confirmLabel={t("Delete my account")}
          description={t("Your name, email, and avatar will be permanently anonymized and every session ends immediately.")}
          factors={factors}
          title={t("Delete your account?")}
          trigger={
            <Button size="sm" variant="destructive">
              <Trash2 aria-hidden className="h-4 w-4" />
              {t("Delete my account")}
            </Button>
          }
          onConfirm={handleDelete}
        />
      </section>
    </div>
  );
}
