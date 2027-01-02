"use client";

import { useI18n } from "@/lib/i18n/context";
import { useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@nayanjaiswal1/kit/ui/alert-dialog";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Textarea } from "@nayanjaiswal1/kit/ui/textarea";
import { LabeledField } from "@/components/shared/labeled-field";
import { BANNER_MESSAGE_MAX, type Maintenance } from "@/lib/site-status";
import { setMaintenanceAction } from "./actions";

interface MaintenanceCardProps {
  maintenance: Maintenance;
}

export function MaintenanceCard({ maintenance }: MaintenanceCardProps) {
  const { t, text } = useI18n();
  const [message, setMessage] = useState(maintenance.message);
  const [pending, setPending] = useState(false);
  const next = !maintenance.enabled;

  async function apply() {
    setPending(true);
    const result = await setMaintenanceAction({ enabled: next, message });
    setPending(false);
    if (result.error) {
      toast.error(text(result.error));
      return;
    }
    toast.success(next ? t("Maintenance mode is on.") : t("Maintenance mode is off."));
  }

  return (
    <div className="card-base">
      <h2 className="section-title">{t("Maintenance mode")}</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {maintenance.enabled
          ? t("On: learners can read but not change anything, and every page shows the message below. Platform staff and sign-in still work.")
          : t("Off. Turning it on makes the whole app read-only for everyone except platform staff and shows the message below on every page.")}
      </p>
      <LabeledField className="mt-4" htmlFor="maintenance-message" label={t("Maintenance message")}>
      <Textarea
        id="maintenance-message"
        maxLength={BANNER_MESSAGE_MAX}
        placeholder={t("Leave empty for the default message")}
        rows={3}
        value={message}
        onChange={(e) => setMessage(e.target.value)}
      />
      </LabeledField>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button className="mt-4" disabled={pending} variant={next ? "destructive" : "default"}>
            {next ? t("Turn on maintenance mode") : t("Turn off maintenance mode")}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{next ? t("Make the app read-only?") : t("Resume normal operation?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {next
                ? t("Every learner and org admin will be unable to save changes until you turn this off.")
                : t("Writes are accepted again right away and the maintenance notice disappears.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={apply}>{next ? t("Turn on") : t("Turn off")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
