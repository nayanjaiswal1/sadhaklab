"use client";

import { useI18n } from "@/lib/i18n/context";
import { PLATFORM_ROLE_LABEL } from "@/lib/platform";
import type { PlatformUser } from "@/lib/platform-users";
import { DemoteStaffButton } from "./demote-staff-button";
import { MakeStaffButton } from "./make-staff-button";

interface Props {
  userId: string;
  name: string;
  role: PlatformUser["platform_role"];
  /** Owners can never change their own role. */
  isSelf: boolean;
}

export function StaffControl({ userId, name, role, isSelf }: Props) {
  const { text } = useI18n();
  if (role === "user") return <MakeStaffButton name={name} userId={userId} />;
  return (
    <div className="flex shrink-0 items-center gap-3">
      <span className="text-sm text-muted-foreground">{text(PLATFORM_ROLE_LABEL[role])}</span>
      {!isSelf && <DemoteStaffButton isOwner={role === "super_admin"} name={name} userId={userId} />}
    </div>
  );
}
