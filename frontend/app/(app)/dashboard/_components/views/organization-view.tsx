import { getI18n } from "@/lib/server/i18n";
import Link from "next/link";

import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { formatDue } from "@/lib/orgs/assignments";
import type { Assignment } from "@/lib/orgs/assignments";
import { countPendingInvites } from "@/lib/orgs/pending-invites";
import { getOrgInvites, getOrgOverview } from "@/lib/orgs/server";
import ROUTES from "@/lib/routes";
import { apiGet, apiGetPage } from "@/lib/server/api";
import { getCurrentOrgId } from "@/lib/server/claims";
import { getContentReportCounts } from "@/lib/server/content-reports";
import { AttentionList, LoadFailures, type AttentionItem } from "../attention-list";
import { Block } from "../block";
import { ProgressRow } from "../progress-row";
import { Sparkline } from "../sparkline";

const ACTIVITY_DAYS = 30;
const ASSIGNMENT_ROWS = 5;
const SMALL_ORG = 20;

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export async function OrganizationView({ perms }: { perms: readonly string[] }) {
  const { formatRelative, formatDate } = await getI18n();
  const orgId = await getCurrentOrgId();
  if (!orgId) return null;
  const can = (code: string) => perms.includes(code);
  const failed: string[] = [];
  const load = <T,>(allowed: boolean, name: string, fn: () => Promise<T>): Promise<T | null> =>
    allowed
      ? fn().catch(() => {
          failed.push(name);
          return null;
        })
      : Promise.resolve(null);

  const [invites, reports, approvals, overview, assignments] = await Promise.all([
    load(can(PERMISSIONS.ADMIN.MANAGE_MEMBERS), "invitations", () => getOrgInvites(orgId)),
    load(can(PERMISSIONS.MODERATION.MANAGE), "reports", getContentReportCounts),
    load(can(PERMISSIONS.CONTENT.APPROVE), "course approvals", () => apiGetPage<{ id: string }>(`/api/orgs/${orgId}/content/approvals/pending`)),
    load(can(PERMISSIONS.ADMIN.VIEW_REPORTS), "activity", () => getOrgOverview(ACTIVITY_DAYS)),
    load(can(PERMISSIONS.ADMIN.MANAGE_ASSIGNMENTS), "assignments", () => apiGet<{ items: Assignment[] }>("/api/org/assignments?limit=100")),
  ]);

  const needs: AttentionItem[] = [];
  const pending = invites ? countPendingInvites(invites.invites) : 0;
  if (pending > 0) {
    needs.push({ key: "invites", title: `${plural(pending, "invitation")}${invites?.next_cursor ? " or more" : ""} not accepted yet`, href: ROUTES.ORG_SETTINGS_INVITES });
  }
  if (reports && reports.open > 0) {
    needs.push({ key: "reports", title: `${plural(reports.open, "content report")} to review`, href: ROUTES.ADMIN_CONTENT_REPORTS });
  }
  if (approvals && approvals.items.length > 0) {
    needs.push({ key: "approvals", title: `${plural(approvals.items.length, "course release")} waiting for approval`, href: ROUTES.ORG_SETTINGS_CONTENT_APPROVAL });
  }
  const work = [...(assignments?.items ?? [])].sort((a, b) => b.overdue - a.overdue || (a.due_at ?? "~").localeCompare(b.due_at ?? "~"));
  for (const a of work.filter((x) => x.overdue > 0).slice(0, ASSIGNMENT_ROWS)) {
    needs.push({ key: a.id, title: `${a.content_title}: ${plural(a.overdue, "person", "people")} overdue`, detail: a.assignee_name, href: ROUTES.orgAssignment(a.id), urgent: true });
  }

  const alone = overview ? overview.current.members <= 1 : false;
  const openWork = work.filter((a) => a.completed < a.recipients).slice(0, ASSIGNMENT_ROWS);
  const active = overview?.current.active ?? 0;
  const share = overview && overview.current.members >= SMALL_ORG ? ` (${Math.round((active / overview.current.members) * 100)}%)` : "";

  return (
    <div className="flex flex-col gap-6">
      <LoadFailures names={failed} />
      {alone ? (
        <Block id="org-start" title="Get started">
          <AttentionList
            items={[
              ...(can(PERMISSIONS.ADMIN.MANAGE_MEMBERS) ? [{ key: "invite", title: "Invite your first people", href: ROUTES.ORG_SETTINGS_INVITES }] : []),
              ...(can(PERMISSIONS.COURSES.CREATE) ? [{ key: "course", title: "Create a course", href: ROUTES.COURSE_NEW }] : []),
            ]}
          />
        </Block>
      ) : (
        <>
          <Block id="org-needs" title="Needs you">
            <AttentionList empty={failed.length === 0 ? "Nothing is waiting on you." : undefined} items={needs} />
          </Block>

          {overview && (
            <Block id="org-activity" link={{ href: ROUTES.ORG_REPORTS_ENGAGEMENT, label: "Report" }} title="Activity">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <p className="text-sm">
                  <span className="font-semibold tabular-nums">{active} of {overview.current.members}</span> members active in the last {ACTIVITY_DAYS} days{share}
                  <span className="text-muted-foreground"> · {overview.previous.active} in the {ACTIVITY_DAYS} before</span>
                </p>
                <Sparkline label={`Active members a day, last ${ACTIVITY_DAYS} days, highest ${Math.max(0, ...overview.days.map((d) => d.active_learners))}`} values={overview.days.map((d) => d.active_learners)} />
              </div>
            </Block>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {overview && overview.quiet.length > 0 && (
              <Block id="org-quiet" link={{ href: ROUTES.ORG_REPORTS, label: overview.quiet_total > overview.quiet.length ? `All ${overview.quiet_total}` : "All learners" }} title="Gone quiet">
                <AttentionList
                  items={overview.quiet.map((q) => ({
                    key: q.user_id,
                    title: q.name,
                    detail: q.last_active_at ? `Last seen ${formatRelative(q.last_active_at)}` : "Never signed in",
                    href: `${ROUTES.ORG_REPORTS_SKILLS}?${new URLSearchParams({ user_id: q.user_id })}`,
                  }))}
                />
              </Block>
            )}
            {openWork.length > 0 && (
              <Block id="org-work" link={{ href: ROUTES.ORG_ASSIGNMENTS, label: "All assignments" }} title="Assigned work">
                <ul className="flex flex-col divide-y divide-border">
                  {openWork.map((a) => (
                    <ProgressRow
                      detail={[a.assignee_name, a.due_at ? `due ${formatDue(a.due_at, { formatDate })}` : "no due date", a.overdue > 0 ? `${a.overdue} overdue` : ""].filter(Boolean).join(" · ")}
                      href={ROUTES.orgAssignment(a.id)}
                      key={a.id}
                      note={`${a.completed}/${a.recipients} done`}
                      pct={a.recipients > 0 ? (a.completed / a.recipients) * 100 : 0}
                      title={a.content_title}
                    />
                  ))}
                </ul>
              </Block>
            )}
          </div>
        </>
      )}
      {alone && <p className="text-sm text-muted-foreground"><Link className="underline" href={ROUTES.ORG_SETTINGS}>Organization settings</Link></p>}
    </div>
  );
}
