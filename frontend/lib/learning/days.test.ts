import { describe, expect, it } from "vite-plus/test";

import type { DayItem } from "@/lib/server/days";

import { groupDayTopics, topicTitle } from "./days";

const item = (over: Partial<DayItem>): DayItem => ({
  id: "1", type: "note", title: "t", context: "JavaScript", subject: "JavaScript", concept: "Promises", slug: "", status: "", detail: "", body: "", sub: "Promises", editable: false, ...over,
});

describe("groupDayTopics", () => {
  it("puts notes, questions and points of one topic together, oldest first", () => {
    const topics = groupDayTopics([
      item({ id: "q", type: "question", slug: "q" }),
      item({ id: "p2", type: "question", subject: "Promises" }),
      item({ id: "p1", type: "question", subject: "Promises" }),
      item({ id: "n" }),
    ]);
    expect(topics).toHaveLength(1);
    expect(topics[0].notes.map((i) => i.id)).toEqual(["n"]);
    expect(topics[0].questions.map((i) => i.id)).toEqual(["q"]);
    expect(topics[0].points.map((i) => i.id)).toEqual(["p1", "p2"]);
  });

  it("keeps course lessons under their course", () => {
    const [topic] = groupDayTopics([item({ type: "course", context: "Go", sub: "Basics", concept: "", subject: "", slug: "go" })]);
    expect(topic).toMatchObject({ type: "course", title: "Basics", parent: "Go" });
  });
});

describe("topicTitle", () => {
  it("never shows a raw key or id", () => {
    expect(topicTitle("javascript.promise", "JavaScript")).toBe("JavaScript promise");
    expect(topicTitle("6d828d90-5be8-49b7-a032-33575b35b33f", "Django ORM")).toBe("Django ORM");
    expect(topicTitle("CI/CD", "DevOps")).toBe("CI/CD");
  });
});
