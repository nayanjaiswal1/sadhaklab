"use client";

import { humanizeKey } from "@/lib/humanize";
import { useI18n } from "@/lib/i18n/context";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Badge } from "@nayanjaiswal1/kit/ui/badge";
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
import {
  verifyGitlabInstallationAction,
  setDefaultGitlabInstallationAction,
  disconnectGitlabInstallationAction,
} from "@/app/(app)/settings/integrations/actions";
import { formatOptionalDate } from "@/components/settings/format-optional-date";

export interface GitlabInstallationStatus {
  id: string;
  name: string;
  is_default: boolean;
  connected: boolean;
  base_url?: string;
  tier?: string;
  auth_kind?: string;
  status?: string;
  gitlab_username?: string;
  has_oauth_app?: boolean;
  last_error?: string | null;
  last_verified_at?: string | null;
  created_at?: string | null;
}

interface GitlabInstallationCardProps {
  installation: GitlabInstallationStatus;
}

export function GitlabInstallationCard({ installation }: GitlabInstallationCardProps) {
  const { t, text, formatDate } = useI18n();

  async function handleVerify() {
    const result = await verifyGitlabInstallationAction(installation.id);
    if (result.error) {
      toast.error(text(result.error));
      return;
    }
    if (result.data?.status === "active") {
      toast.success(t("Connection verified. The token is working."));
    } else {
      toast.error(t("Verification failed. See the error below."));
    }
  }

  async function handleSetDefault() {
    const result = await setDefaultGitlabInstallationAction(installation.id);
    if (result.error) {
      toast.error(text(result.error));
      return;
    }
    toast.success(t("\"{name}\" is now the default connection.", { name: installation.name }));
  }

  async function handleDisconnect() {
    const result = await disconnectGitlabInstallationAction(installation.id);
    if (result.error) {
      toast.error(text(result.error));
      return;
    }
    toast.success(t("\"{name}\" disconnected.", { name: installation.name }));
  }

  return (
    <div className="flex flex-wrap items-start justify-between gap-4 rounded-lg border border-border p-4">
      <div className="min-w-0 flex items-start gap-3">
        <ShieldCheck aria-hidden className="mt-1 h-8 w-8 flex-shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">
            {installation.name}
            {installation.is_default && <Badge className="ms-2 align-middle" variant="secondary">{t("Default")}</Badge>}
          </p>
          <p className="text-xs text-muted-foreground truncate">{installation.base_url}</p>
          <p className="text-xs text-muted-foreground">
            {installation.auth_kind === "oauth" ? t("OAuth service account") : t("Personal access token")}
            {installation.gitlab_username ? ` · @${installation.gitlab_username}` : ""}
            {" · "}{t("Last verified {when}", { when: formatOptionalDate(installation.last_verified_at, { t, formatDate }) })}
          </p>
          <div className="mt-1 flex flex-wrap gap-1">
            <Badge variant={installation.status === "active" ? "secondary" : "destructive"}>
              {text(humanizeKey(installation.status ?? ""))}
            </Badge>
            <Badge variant="outline">{installation.tier}</Badge>
            {installation.has_oauth_app && <Badge variant="outline">{t("Members can connect")}</Badge>}
          </div>
          {installation.last_error && (
            <p className="mt-2 text-xs text-destructive">{text(installation.last_error)}</p>
          )}
        </div>
      </div>
      <div className="flex flex-shrink-0 flex-wrap gap-2">
        <Button className="touch-target" size="sm" variant="outline" onClick={handleVerify}>
          {t("Verify")}
        </Button>
        {!installation.is_default && (
          <Button className="touch-target" size="sm" variant="outline" onClick={handleSetDefault}>
            {t("Set default")}
          </Button>
        )}
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button className="touch-target" size="sm" variant="outline">
              {t("Disconnect")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("Disconnect \"{name}\"?", { name: installation.name })}</AlertDialogTitle>
              <AlertDialogDescription>
                {installation.is_default
                  ? t("This is the default connection. Set another one as default first if other connections exist.")
                  : t("Any project assignment pinned to this connection will need a different one before it can be deleted.")}
                {" "}{t("Every member's personal GitLab connection tied to it will stop working too.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={handleDisconnect}
              >
                {t("Disconnect")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
