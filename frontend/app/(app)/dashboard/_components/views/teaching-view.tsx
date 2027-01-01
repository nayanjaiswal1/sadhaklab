import Link from "next/link";
import { Video } from "lucide-react";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ResponsiveTable } from "@nayanjaiswal1/kit/ui/responsive-table";
import { ClaimTicketButton } from "@/components/mentoring/claim-ticket-button";
import { MeetingLinkStatus } from "@/components/sessions/meeting-link-status";
import { SessionOutcomeControl } from "@/components/sessions/session-outcome-control";
import { getGradingQueue } from "@/lib/assessments/server";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { formatLastActive } from "@/lib/mentoring/format";
import ROUTES from "@/lib/routes";
import { viewerTimeZone } from "@/lib/server/auth";
import { getOrgCourseSummaries } from "@/lib/server/course-analytics";
import { formatSessionRange } from "@/lib/sessions/format";
import { AgeChip } from "../age-chip";
import { AttentionList, LoadFailures, type AttentionItem } from "../attention-list";
import { Block } from "../block";
import {
  checkInStudents,
  loadGroupPulse,
  loadMentorGroups,
  loadMentorSessions,
  loadMentorTickets,
} from "../mentor/mentor-data";

const ROWS = 6;
const COURSE_ROWS = 6;
const GRADING_ROWS = 5;
const CHECK_IN_ROWS = 5;
const STUCK_ROWS = 3;

export async function TeachingView({ perms, userId }: { perms: readonly string[]; userId: string }) {
  const mentors = perms.includes(PERMISSIONS.MENTORING.MANAGE_BATCHES);
  const canAnalytics = perms.includes(PERMISSIONS.COURSES.CREATE) && perms.includes(PERMISSIONS.COURSES.VIEW_ANALYTICS);
  const canResults = perms.includes(PERMISSIONS.ASSESSMENTS.VIEW_RESULTS);
  const canTickets = mentors && perms.includes(PERMISSIONS.MENTORING.VIEW_TICKETS);
  const failed: string[] = [];
  const [sessions, tickets, grading, pulse, groups, summaries, timeZone] = await Promise.all([
    loadMentorSessions(userId),
    loadMentorTickets(userId, canTickets),
    canResults ? getGradingQueue(GRADING_ROWS).catch(() => (failed.push("the grading queue"), null)) : null,
    loadGroupPulse(mentors, mentors && canResults),
    mentors ? loadMentorGroups(true) : [],
    canAnalytics ? getOrgCourseSummaries(COURSE_ROWS, true).catch(() => (failed.push("your courses"), null)) : null,
    viewerTimeZone(),
  ]);

  const names = new Map(pulse.flatMap(({ analytics }) => analytics.roster.map((m) => [m.user_id, m.name] as const)));
  const who = (id: string) => names.get(id) ?? "A student";
  const next = sessions?.upcoming[0];
  const activeGroups = groups.filter((g) => g.status === "active").length;

  const waiting: AttentionItem[] = [
    ...(tickets?.mine ?? []).slice(0, ROWS).map((t) => ({
      key: t.id,
      title: `${who(t.requester_id)} asked for help`,
      detail: <AgeChip since={t.created_at} />,
      href: ROUTES.mentoringTicketChat(t.id),
    })),
    ...(tickets?.unclaimed ?? []).slice(0, ROWS).map((t) => ({
      key: t.id,
      title: `${who(t.requester_id)} is waiting for a mentor`,
      detail: <AgeChip since={t.created_at} />,
      action: <ClaimTicketButton ticketId={t.id} />,
    })),
    ...groups.filter((g) => g.unresolved_count > 0).map((g) => ({
      key: g.id,
      title: `${g.name}: ${g.unresolved_count} unanswered ${g.unresolved_count === 1 ? "question" : "questions"}`,
      href: ROUTES.groupTab(g.id, "chat"),
    })),
    ...(sessions?.needsOutcome ?? []).map((s) => ({
      key: s.id,
      title: `How did “${s.title}” go?`,
      detail: formatSessionRange(s.starts_at, s.ends_at, "medium", timeZone),
      action: <SessionOutcomeControl sessionId={s.id} startsAt={s.starts_at} status={s.status} />,
    })),
    ...(grading?.items ?? []).map((i) => ({
      key: i.attempt_id,
      title: `Grade ${i.assessment_title} · ${i.user_name ?? "Anonymous"}`,
      detail: (
        <>
          {i.submitted_at && <AgeChip since={i.submitted_at} />}
          {i.ungraded_answers} {i.ungraded_answers === 1 ? "answer" : "answers"}
        </>
      ),
      href: ROUTES.assessmentResults(i.assessment_id),
    })),
  ];
  const moreToGrade = grading ? grading.total - grading.items.length : 0;

  const checkIn = checkInStudents(pulse);
  const stuck = pulse
    .flatMap(({ group, analytics }) => analytics.chapter_hint_ranking.map((c) => ({ ...c, group })))
    .filter((c) => c.avg_hints > 0)
    .sort((a, b) => b.avg_hints - a.avg_hints)
    .slice(0, STUCK_ROWS);

  return (
    <div className="flex flex-col gap-6">
      <LoadFailures names={failed} />
      {next && (
        <div className="card-base flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <Link className="block truncate font-medium hover:underline" href={ROUTES.session(next.id)}>{next.title}</Link>
            <p className="truncate text-sm text-muted-foreground">
              Next session · {next.student_name ?? next.group_name ?? "Student"} · {formatSessionRange(next.starts_at, next.ends_at, "medium", timeZone)}
            </p>
            <MeetingLinkStatus canRetry session={next} />
          </div>
          {next.meeting_url && (
            <Button asChild size="sm">
              <a href={next.meeting_url} rel="noopener noreferrer" target="_blank"><Video aria-hidden className="h-4 w-4" />Join call</a>
            </Button>
          )}
        </div>
      )}

      <Block id="mentor-waiting" link={canTickets ? { href: ROUTES.MENTORING_TICKETS, label: "All tickets" } : undefined} title="Waiting on you">
        <AttentionList empty={failed.length === 0 ? "Nothing is waiting on you." : undefined} items={waiting} />
        {moreToGrade > 0 && <p className="text-xs text-muted-foreground">{moreToGrade} more to grade.</p>}
      </Block>

      {summaries && (
        <Block id="teach-courses" link={{ href: ROUTES.TEACH_ANALYTICS, label: "All courses" }} title="Your courses">
          {summaries.courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              <Link className="underline" href={ROUTES.COURSE_NEW}>Create your first course.</Link>
            </p>
          ) : (
            <ResponsiveTable>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-muted-foreground">
                    {["Course", "Enrolled", "Active 7 days", "Falling behind", "Avg progress", "Finished"].map((h) => (
                      <th className="py-2 pe-4 text-start font-medium" key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {summaries.courses.map((c) => (
                    <tr className="border-t border-border tabular-nums" key={c.course_id}>
                      <td className="py-2 pe-4">
                        <Link className="font-medium hover:underline" href={ROUTES.courseEditAnalytics(c.slug)}>{c.title}</Link>
                        {c.status !== "published" && <span className="ms-2 text-xs text-muted-foreground">{c.status}</span>}
                      </td>
                      <td className="py-2 pe-4">{c.enrolled}</td>
                      <td className="py-2 pe-4">{c.active_last_7d}</td>
                      <td className="py-2 pe-4">{c.falling_behind || "-"}</td>
                      <td className="py-2 pe-4">{Math.round(c.avg_progress_pct)}%</td>
                      <td className="py-2 pe-4">{c.completed}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ResponsiveTable>
          )}
        </Block>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {mentors && canResults && (
          <Block id="mentor-checkin" link={{ href: ROUTES.GROUPS, label: "My groups" }} title="Check in with">
            <AttentionList
              empty="Everyone has been active this week."
              items={checkIn.slice(0, CHECK_IN_ROWS).map((s) => ({
                key: s.user_id,
                title: s.name,
                detail: `${s.last_active_at ? `Last active ${formatLastActive(s.last_active_at)}` : "Never active"} · ${s.group_name}`,
                href: `${ROUTES.groupTab(s.group_id, "progress")}?${new URLSearchParams({ q: s.email })}`,
              }))}
            />
            {activeGroups > pulse.length && <p className="text-xs text-muted-foreground">From {pulse.length} of {activeGroups} groups.</p>}
          </Block>
        )}
        {stuck.length > 0 && (
          <Block id="mentor-stuck" title="Where students get stuck">
            <AttentionList
              items={stuck.map((c) => ({
                key: `${c.group.id}-${c.section_id}`,
                title: c.section_title,
                detail: `${c.avg_hints.toFixed(1)} hints on average · ${c.group.name}`,
                href: ROUTES.groupTab(c.group.id, "analytics"),
              }))}
            />
          </Block>
        )}
      </div>
    </div>
  );
}
