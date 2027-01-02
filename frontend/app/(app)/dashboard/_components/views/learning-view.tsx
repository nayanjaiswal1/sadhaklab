import Link from "next/link";
import { Flame } from "lucide-react";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ActionItems } from "@/components/cohort/action-items";
import { getMyActionItems, getOpenAdmissions } from "@/lib/cohort/server";
import { rankNextSteps, type NextStep, type WeekActivity } from "@/lib/dashboard/learner-next";
import type { Translate } from "@/lib/i18n/translate";
import { isOverloaded, keepGoingItems } from "@/lib/learning-load/load";
import { formatDue } from "@/lib/orgs/assignments";
import { getMyAssignments } from "@/lib/orgs/server";
import ROUTES from "@/lib/routes";
import { getMyGroups } from "@/lib/server/groups";
import { getI18n } from "@/lib/server/i18n";
import { getLeaderboard } from "@/lib/server/rewards";
import { cn } from "@/lib/utils";
import { AttentionList, type AttentionItem } from "../attention-list";
import { Block } from "../block";
import { FocusNote } from "../learner/focus-note";
import {
  assessmentHref,
  loadDueCards,
  loadEnrollments,
  loadLearningLoad,
  loadTracks,
  loadUpcoming,
  loadWeek,
} from "../learner/learner-data";
import { ProgressRow } from "../progress-row";

const KEEP_GOING_ROWS = 4;

function nowMs(): number {
  return Date.now();
}

async function Week({ week }: { week: WeekActivity }) {
  const { t, intlLocale } = await getI18n();
  const weekday = new Intl.DateTimeFormat(intlLocale, { weekday: "long", timeZone: "UTC" });
  return (
    <div className="flex items-center gap-3">
      <ol aria-label={t("This week")} className="flex gap-1">
        {week.days.map((d) => (
          <li className={cn("h-2.5 w-2.5 rounded-full border", d.active ? "border-primary bg-primary" : "border-border")} key={d.date}>
            <span className="sr-only">{`${weekday.format(new Date(`${d.date}T00:00:00Z`))}: ${d.active ? t("active") : t("no activity")}`}</span>
          </li>
        ))}
      </ol>
      <span className="flex items-center gap-1 text-xs text-muted-foreground">
        <Flame aria-hidden className={cn("h-3.5 w-3.5", week.streak > 0 && "text-primary")} />
        {t("{count} of 7 days", { count: week.activeCount })}
      </span>
    </div>
  );
}

function NextCard({ step, then, t }: { step: NextStep; then: NextStep | undefined; t: Translate["t"] }) {
  const external = step.href.startsWith("http");
  return (
    <div className="card-base flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className={cn("text-xs", step.urgent ? "font-medium text-destructive" : "text-muted-foreground")}>{step.why}</p>
        <h2 className="section-title break-words">{step.title}</h2>
        {then && <p className="truncate text-xs text-muted-foreground">{t("Then")} {then.title}</p>}
      </div>
      <Button asChild className="shrink-0">
        <Link href={step.href} rel={external ? "noopener noreferrer" : undefined} target={external ? "_blank" : undefined}>{step.cta}</Link>
      </Button>
    </div>
  );
}

interface LearningViewProps {
  coursesOnly: boolean;
}

export async function LearningView({ coursesOnly }: LearningViewProps) {
  const [enrollments, tracks, dueCards, upcoming, week, load, assignments, actionItems, admissions, groups, i18n] = await Promise.all([
    loadEnrollments(),
    coursesOnly ? null : loadTracks(),
    coursesOnly ? null : loadDueCards(),
    coursesOnly ? [] : loadUpcoming(),
    coursesOnly ? null : loadWeek(),
    loadLearningLoad(),
    getMyAssignments().catch(() => []),
    getMyActionItems().catch(() => []),
    getOpenAdmissions().catch(() => []),
    coursesOnly ? [] : getMyGroups(),
    getI18n(),
  ]);
  const { t, intlLocale } = i18n;
  const group = groups[0];
  const me = group ? (await getLeaderboard("group", group.id, undefined, 1, 0))?.me : undefined;
  const rank = me && me.xp > 0 ? me.rank : undefined;

  const [hero, then] = rankNextSteps({
    now: nowMs(),
    assessments: upcoming.flatMap((u) => {
      if (u.kind !== "assessment") return [];
      const href = assessmentHref(u.assessment);
      return href ? [{ id: u.assessment.id, title: u.assessment.title, endsAt: u.assessment.ends_at ? Date.parse(u.assessment.ends_at) : null, href }] : [];
    }),
    events: upcoming.flatMap((u) =>
      u.kind === "event" ? [{ id: u.event.id, title: u.event.title, startsAt: Date.parse(u.event.starts_at), href: `${ROUTES.CALENDAR}?event=${u.event.id}` }] : [],
    ),
    dueCards: dueCards?.total ?? 0,
    revisionsDue: tracks?.revisions.reduce((n, r) => n + r.count, 0) ?? 0,
    courses: enrollments.map((e) => ({ slug: e.course.slug, title: e.course.title, completed: e.progress.completed, total: e.progress.total, href: ROUTES.courseLearn(e.course.slug) })),
    tracks: (tracks?.rows ?? []).map((r) => ({ key: r.key, kind: r.kind, title: r.title, next: r.next, href: r.continueHref })),
  }, i18n);

  const date = (iso: string) => new Date(iso).toLocaleDateString(intlLocale, { month: "short", day: "numeric" });
  const due: AttentionItem[] = [
    ...assignments
      .filter((a) => a.state !== "completed")
      .map((a) => ({
        key: a.assignment_id,
        title: a.title,
        detail: a.overdue ? t("Overdue · {date}", { date: formatDue(a.due_at, intlLocale) }) : a.due_at ? t("Due {date}", { date: formatDue(a.due_at, intlLocale) }) : "",
        href: a.content_type === "course" ? ROUTES.course(a.slug) : ROUTES.learningPath(a.slug),
        urgent: a.overdue,
      })),
    ...upcoming.flatMap((u): AttentionItem[] => {
      if (u.kind === "event") {
        return hero?.key === `e-${u.event.id}` ? [] : [{ key: u.event.id, title: u.event.title, detail: date(u.event.starts_at), href: `${ROUTES.CALENDAR}?event=${u.event.id}` }];
      }
      const { assessment } = u;
      if (hero?.key === `a-${assessment.id}`) return [];
      return [{ key: assessment.id, title: assessment.title, detail: assessment.ends_at ? t("Due {date}", { date: date(assessment.ends_at) }) : "", href: assessmentHref(assessment) ?? ROUTES.ASSESSMENTS }];
    }),
  ];
  const openAdmissions = admissions.filter((g) => (g.is_open && !g.my_status) || g.my_status === "pending" || g.my_status === "waitlisted");
  if (openAdmissions.length > 0) {
    due.push({ key: "admissions", title: t("Group applications"), detail: openAdmissions.map((g) => g.name).slice(0, 3).join(", "), href: ROUTES.ADMISSIONS });
  }

  const going = keepGoingItems(load, hero, tracks === null);
  const meta = new Map(tracks?.rows.map((r) => [r.key.slice(2), r.meta]));
  const goingRows = going.map((i) => ({ key: i.id, href: i.href, title: i.title, pct: i.pct, note: meta.get(i.id) ?? `${i.pct}%` }));
  const overloaded = isOverloaded({ ...load, items: going });
  const isNew = enrollments.length === 0 && (tracks?.rows.length ?? 0) === 0;

  return (
    <div className="flex flex-col gap-6">
      {week && <Week week={week} />}

      {isNew && !hero ? (
        <div className="card-base flex flex-col gap-3 p-4">
          <h2 className="section-title">{t("Pick your first course")}</h2>
          <div className="flex flex-wrap gap-2">
            <Button asChild><Link href={ROUTES.COURSES}>{t("Browse courses")}</Link></Button>
            {!coursesOnly && <Button asChild variant="outline"><Link href={ROUTES.PATHS}>{t("Explore paths")}</Link></Button>}
          </div>
        </div>
      ) : (
        hero && <NextCard step={hero} t={t} then={then} />
      )}

      {due.length > 0 && (
        <Block id="learn-due" link={coursesOnly ? undefined : { href: ROUTES.CALENDAR, label: t("Calendar") }} title={t("Due")}>
          <AttentionList items={due} />
        </Block>
      )}

      {actionItems.length > 0 && (
        <Block id="learn-actions" title={t("Action items from your mentor sessions")}>
          <ActionItems linkToSession viewerIsMentor items={actionItems} viewerId={undefined} />
        </Block>
      )}

      {goingRows.length > 0 && (
        <Block id="learn-going" link={{ href: ROUTES.COURSES, label: t("My courses") }} title={t("Keep going")}>
          {overloaded && going[0].pct > 0 && <FocusNote count={going.length} nearest={going[0]} />}
          <ul className="flex flex-col divide-y divide-border">
            {goingRows.slice(0, KEEP_GOING_ROWS).map(({ key, ...row }) => <ProgressRow key={key} {...row} />)}
          </ul>
          {goingRows.length > KEEP_GOING_ROWS && (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm text-muted-foreground hover:text-foreground">
                {t("+{count} more", { count: goingRows.length - KEEP_GOING_ROWS })}
              </summary>
              <ul className="flex flex-col divide-y divide-border">
                {goingRows.slice(KEEP_GOING_ROWS).map(({ key, ...row }) => <ProgressRow key={key} {...row} />)}
              </ul>
            </details>
          )}
        </Block>
      )}

      {group && rank ? (
        <p className="border-t border-border pt-4 text-sm">
          <Link className="hover:underline" href={`${ROUTES.LEADERBOARD}?scope=group&scope_id=${group.id}`}>
            {t("You are number {rank} in {group}", { rank, group: group.name })}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
