import { humanizeKey } from "@/lib/humanize";
import type { DayItem } from "@/lib/server/days";

export interface DayTopic {
  key: string;
  type: "topic" | "task" | "path" | "course";
  title: string;
  parent: string;
  first: DayItem;
  notes: DayItem[];
  questions: DayItem[];
  points: DayItem[];
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const KEY = /^[a-z0-9]+([-_.][a-z0-9]+)+$/;

export function topicTitle(concept: string, subject: string): string {
  if (!concept || UUID.test(concept)) return subject;
  return KEY.test(concept) ? humanizeKey(concept) : concept;
}

export function groupDayTopics(items: DayItem[]): DayTopic[] {
  const topics = new Map<string, DayTopic>();
  for (const item of items) {
    const learned = item.type === "note" || item.type === "question";
    const type = item.type === "note" || item.type === "question" ? "topic" : item.type;
    const key = learned ? `topic|${item.concept}` : `${type}|${item.context}|${item.sub}`;
    let topic = topics.get(key);
    if (!topic) {
      const title = learned ? topicTitle(item.concept, item.subject) : item.sub || item.context;
      const parent = learned ? item.subject : item.context;
      topic = { key, type, title, parent: parent === title || parent === item.concept ? "" : parent, first: item, notes: [], questions: [], points: [] };
      topics.set(key, topic);
    }
    const list = item.type !== "question" ? topic.notes : item.slug ? topic.questions : topic.points;
    list.unshift(item);
  }
  return [...topics.values()];
}
