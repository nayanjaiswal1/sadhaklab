import "server-only";

import { cache } from "react";

import { FEATURES } from "@/lib/features";
import { getGroupAnalytics, getGroups, getMyGroups } from "@/lib/server/groups";
import type { GroupAnalytics, MemberProgress } from "@/lib/server/groups";
import { getFeatureConfig } from "@/lib/server/features";
import { getMyAvailability, listSessions } from "@/lib/server/sessions";
import { getTicketQueue } from "@/lib/server/tickets";
import { TICKET_KIND } from "@/lib/constants";

const ANALYTICS_GROUP_LIMIT = 6;
const QUIET_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface MentorGroup {
  id: string;
  name: string;
  status: string;
  member_count: number;
  unresolved_count: number;
}

export interface GroupPulse {
  group: MentorGroup;
  analytics: GroupAnalytics;
}

export interface CheckInStudent extends MemberProgress {
  group_id: string;
  group_name: string;
}

export const loadMentorGroups = cache(async (canList: boolean): Promise<MentorGroup[]> => {
  const groups = canList
    ? await getGroups().catch(() => [])
    : (await getMyGroups()).map((b) => ({ ...b, unresolved_count: 0 }));
  return [...groups].sort((a, b) => Number(b.status === "active") - Number(a.status === "active"));
});

export const loadGroupPulse = cache(async (canList: boolean, canResults: boolean): Promise<GroupPulse[]> => {
  if (!canResults) return [];
  const active = (await loadMentorGroups(canList)).filter((b) => b.status === "active").slice(0, ANALYTICS_GROUP_LIMIT);
  const rows = await Promise.all(
    active.map(async (group) => {
      const analytics = await getGroupAnalytics(group.id).catch(() => null);
      return analytics ? { group, analytics } : null;
    }),
  );
  return rows.filter((r) => r !== null);
});

export const loadMentorSessions = cache(async (userId: string) => {
  const features = await getFeatureConfig();
  const enabled =
    features.orgFeatures.includes(FEATURES.SESSION_BOOKING) && features.entitlements.includes(FEATURES.SESSION_BOOKING);
  if (!enabled) return null;
  const [upcoming, past, availability] = await Promise.all([
    listSessions("upcoming"),
    listSessions("past"),
    getMyAvailability().catch(() => null),
  ]);
  const mine = (s: { mentor_id: string }) => s.mentor_id === userId;
  return {
    upcoming: upcoming.filter(mine),
    needsOutcome: past.filter((s) => mine(s) && s.status === "scheduled"),
    hasAvailability: availability ? availability.rules.some((r) => r.active) : true,
  };
});

export const loadMentorTickets = cache(async (userId: string, canTickets: boolean) => {
  if (!canTickets) return null;
  const tickets = await getTicketQueue(TICKET_KIND.MENTORSHIP).catch(() => null);
  if (!tickets) return null;
  const oldestFirst = [...tickets].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return {
    mine: oldestFirst.filter((t) => t.assigned_to === userId && t.status === "assigned"),
    unclaimed: oldestFirst.filter((t) => t.status === "open" && !t.assigned_to),
  };
});

export function checkInStudents(pulse: GroupPulse[]): CheckInStudent[] {
  const cutoff = Date.now() - QUIET_DAYS * DAY_MS;
  const seen = new Set<string>();
  const rows: CheckInStudent[] = [];
  for (const { group, analytics } of pulse) {
    for (const m of analytics.roster) {
      if (seen.has(m.user_id) || (m.last_active_at && new Date(m.last_active_at).getTime() >= cutoff)) continue;
      seen.add(m.user_id);
      rows.push({ ...m, group_id: group.id, group_name: group.name });
    }
  }
  const idleMs = (m: MemberProgress) => (m.last_active_at ? new Date(m.last_active_at).getTime() : 0);
  return rows.sort((a, b) => idleMs(a) - idleMs(b));
}
