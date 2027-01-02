"use client";

import { useI18n } from "@/lib/i18n/context";
import Link from "next/link";
import { BookOpen, CheckCircle2, ChevronRight, GraduationCap, Route, type LucideIcon } from "lucide-react";

import { DayEntry } from "@/components/learning/days/day-entry";
import { StatusBadge, topicHref } from "@/components/questions/bits";
import { groupDayTopics, type DayTopic } from "@/lib/learning/days";
import type { PointStatus } from "@/lib/questions/types";
import ROUTES from "@/lib/routes";
import type { DayItem, LearningDay } from "@/lib/server/days";

interface DayCardProps {
  day: LearningDay;
}

const ICON: Record<DayTopic["type"], LucideIcon> = { topic: BookOpen, task: CheckCircle2, path: Route, course: GraduationCap };

const LEADING_DATE = /^\d{4}-\d{2}-\d{2}[\s:\-–—·]*/;

const LINK = "font-medium text-primary underline-offset-4 hover:underline";

const titleOf = (item: DayItem) => item.title.replace(LEADING_DATE, "") || item.title;

const hrefFor = ({ type, first }: DayTopic) => {
  if (type === "path") return ROUTES.learningPath(first.slug);
  if (type === "course") return ROUTES.course(first.slug);
  if (type === "task") return ROUTES.NOW;
  return ROUTES.learningConcept(first.subject, first.concept);
};

function TopicBlock({ topic }: { topic: DayTopic }) {
  const Icon = ICON[topic.type];
  const asked = topic.questions.length + topic.points.length;
  return (
    <article className="card-base flex min-w-0 flex-col gap-3 p-4">
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h3 className="subsection-title flex min-w-0 items-center gap-2">
          <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          <Link className="min-w-0 break-words hover:text-primary hover:underline" href={hrefFor(topic)}>
            {topic.title}
          </Link>
          {topic.parent ? <span className="shrink-0 text-xs font-normal text-muted-foreground">{topic.parent}</span> : null}
        </h3>
        {topic.questions.length > 0 ? (
          <Link className={`text-sm ${LINK}`} href={topicHref(topic.first.concept)}>
            Revise
          </Link>
        ) : null}
      </header>
      {topic.notes.length > 0 ? (
        <ul className="flex min-w-0 flex-col gap-1">
          {topic.notes.map((item) =>
            item.body || item.detail ? (
              <DayEntry key={item.id} text={item.body || item.detail} title={titleOf(item)} />
            ) : (
              <li className="px-3 py-2 text-sm" key={item.id}>
                {titleOf(item)}
              </li>
            ),
          )}
        </ul>
      ) : null}
      {asked > 0 ? (
        <details className="group/more min-w-0 border-t border-border pt-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md px-3 text-sm text-muted-foreground hover:bg-muted [&::-webkit-details-marker]:hidden">
            <ChevronRight aria-hidden className="size-4 shrink-0 transition-transform duration-fast group-open/more:rotate-90 motion-reduce:transition-none" />
            Questions and key points
            <span className="tabular-nums">{asked}</span>
          </summary>
          <div className="flex min-w-0 flex-col gap-3 pt-1">
            {topic.questions.length > 0 ? (
              <ul className="flex min-w-0 flex-col gap-1">
                {topic.questions.map((item) => (
                  <DayEntry badge={<StatusBadge status={item.status as PointStatus} />} key={item.id} text={item.detail} title={titleOf(item)}>
                    <Link className={`w-fit ${LINK}`} href={ROUTES.learningQuestion(item.slug)}>
                      Practise this question
                    </Link>
                  </DayEntry>
                ))}
              </ul>
            ) : null}
            {topic.points.length > 0 ? (
              <ul aria-label="Key points" className="flex min-w-0 flex-col gap-1">
                {topic.points.map((item) => (
                  <li className="flex min-w-0 items-center gap-3 px-3 py-1 text-sm" key={item.id}>
                    <span className="min-w-0 flex-1 break-words">{titleOf(item)}</span>
                    <StatusBadge status={item.status as PointStatus} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </details>
      ) : null}
    </article>
  );
}

export function DayCard({ day }: DayCardProps) {
  const { formatDate } = useI18n();
  const date = new Date(`${day.date}T00:00:00`);
  const weekday = formatDate(date, { weekday: "long", timeZone: undefined });
  const rest = formatDate(date, { month: "short", day: "numeric", year: "numeric", timeZone: undefined });
  const topics = groupDayTopics(day.items);
  return (
    <section aria-label={`${weekday}, ${rest}`} className="flex min-w-0 flex-col gap-4 border-t border-border pt-5">
      <header className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h2 className="section-title">{weekday}</h2>
        <p className="text-sm text-muted-foreground">{rest}</p>
        <p className="text-xs text-muted-foreground">
          · {topics.length} {topics.length === 1 ? "topic" : "topics"}
        </p>
      </header>
      {topics.map((topic) => (
        <TopicBlock key={topic.key} topic={topic} />
      ))}
    </section>
  );
}
