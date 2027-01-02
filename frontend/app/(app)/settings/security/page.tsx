import { apiGet } from "@/lib/server/api";
import { ChangePasswordCard } from "@/components/settings/change-password-card";
import { MfaCard, type MfaStatus } from "@/components/settings/mfa-card";
import { SessionsCard, type DeviceSession } from "@/components/settings/sessions-card";
import { ViewAsHistoryCard } from "@/components/settings/view-as-history-card";
import type { StepUpFactors } from "@/lib/auth/step-up";
import type { ViewAsHistoryEntry } from "@/lib/view-as";
import { PasskeyManager, type PasskeyCredential } from "@/components/settings/passkey-manager";

export const metadata = { title: "Security" };

export default async function SettingsSecurityPage() {
  const [{ credentials }, mfa, { sessions }, { items: viewAs }, factors] = await Promise.all([
    apiGet<{ credentials: PasskeyCredential[] }>("/api/auth/webauthn/credentials"),
    apiGet<MfaStatus>("/api/auth/mfa"),
    apiGet<{ sessions: DeviceSession[] }>("/api/auth/sessions"),
    apiGet<{ items: ViewAsHistoryEntry[] }>("/api/auth/view-as/history"),
    apiGet<StepUpFactors>("/api/auth/step-up"),
  ]);

  return (
    <div className="space-y-6">
      <div className="scroll-mt-24" id="sign-in">
        <ChangePasswordCard />
      </div>
      <MfaCard factors={factors} status={mfa} />
      <PasskeyManager credentials={credentials} factors={factors} />
      <SessionsCard sessions={sessions} />
      <ViewAsHistoryCard entries={viewAs} />
    </div>
  );
}
