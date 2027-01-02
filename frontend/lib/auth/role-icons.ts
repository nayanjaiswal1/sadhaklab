import {
  BookOpen,
  Crown,
  Eye,
  HeartHandshake,
  LifeBuoy,
  Presentation,
  ShieldCheck,
  UserCog,
  type LucideIcon,
} from "lucide-react";

export const ROLE_ICONS = {
  org_owner: Crown,
  tenant_admin: ShieldCheck,
  instructor: Presentation,
  mentor: HeartHandshake,
  member: BookOpen,
  viewer: Eye,
  support_agent: LifeBuoy,
} satisfies Record<string, LucideIcon>;

export type SystemRole = keyof typeof ROLE_ICONS;

export const SYSTEM_ROLES = Object.keys(ROLE_ICONS) as SystemRole[];

export function roleIcon(name: string): LucideIcon {
  return Object.hasOwn(ROLE_ICONS, name) ? ROLE_ICONS[name as SystemRole] : UserCog;
}
