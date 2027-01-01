import { PERMISSIONS } from "@/lib/auth/permission-codes";

const VIEWS = {
  organization: { label: "Organization", markers: [PERMISSIONS.ADMIN.MANAGE_ORG] },
  teaching: { label: "Teaching", markers: [PERMISSIONS.COURSES.CREATE, PERMISSIONS.MENTORING.MANAGE_BATCHES] },
  learning: { label: "My learning", markers: [PERMISSIONS.PRACTICE.USE] },
} as const;

export type DashboardView = keyof typeof VIEWS;

const ORDER = Object.keys(VIEWS) as DashboardView[];

function holds(perms: readonly string[], view: DashboardView) {
  return VIEWS[view].markers.some((marker) => perms.includes(marker));
}

export function isDashboardView(value: unknown): value is DashboardView {
  return typeof value === "string" && ORDER.includes(value as DashboardView);
}

export function viewLabel(view: DashboardView) {
  return VIEWS[view].label;
}

export function availableViews(perms: readonly string[]): DashboardView[] {
  const views = ORDER.filter((v) => holds(perms, v));
  return views.length > 0 ? views : ["learning"];
}

export function resolveView(perms: readonly string[], saved?: string | null): DashboardView {
  const views = availableViews(perms);
  return isDashboardView(saved) && views.includes(saved) ? saved : views[0];
}

export function isSupportOnly(perms: readonly string[]): boolean {
  return perms.includes(PERMISSIONS.SUPPORT.MANAGE) && !ORDER.slice(0, -1).some((v) => holds(perms, v));
}
