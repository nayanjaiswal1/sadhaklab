"use server";

import ROUTES from "@/lib/routes";
import { apiAction } from "@/lib/server/api";
import { getMyPermissions } from "@/lib/server/permissions";
import { PERMISSIONS, ACCESS } from "@/lib/auth/permission-codes";
import { LIST_SEARCH_MAX } from "@/lib/constants";
import { displayTitle } from "@/lib/labs/catalog-params";
import type { FinderEntry } from "@/lib/finder/scope-actions";
import type { LabCatalogEntry } from "@/lib/labs";
import type { LibraryItemPage } from "@/lib/library/types";
import type { Question } from "@/lib/assessments/types";
import type { ConceptSummary } from "@/lib/server/concepts";
import type { LearningDaysPage } from "@/lib/server/days";
import type { Post } from "@/lib/server/interview-exp";
import type { Capture } from "@/lib/server/captures";
import type { WikiPageDetail, WikiSearchResult } from "@/lib/server/wiki";

const PER_SOURCE = 5;

interface Source {
  permissions: readonly string[];
  find: (q: string, encoded: string) => Promise<FinderEntry[]>;
}

const read = async <T>(path: string): Promise<T | undefined> => (await apiAction<T>("GET", path)).data;

const entry = (label: string, href: string, description: string): FinderEntry => ({ label: label.replace(/[*`]/g, ""), href, description, kind: "content" });

const contains = (q: string, ...values: (string | undefined)[]) =>
  values.some((v) => v?.toLowerCase().includes(q.toLowerCase()));

const SOURCES: Source[] = [
  {
    permissions: [PERMISSIONS.CONTENT.WIKI],
    find: async (_, encoded) => {
      const hits = (await read<WikiSearchResult[]>(`/api/wiki/search?q=${encoded}`)) ?? [];
      const pages = await Promise.all(
        hits.slice(0, PER_SOURCE).map(async (hit) => {
          const page = await read<WikiPageDetail>(`/api/wiki/pages/${hit.page_id}`);
          if (!page) return null;
          return entry(hit.title, ROUTES.wikiPage(page.space_slug, ...page.breadcrumb.map((b) => b.slug)), `Wiki · ${hit.space_name}`);
        }),
      );
      return pages.filter((p) => p !== null);
    },
  },
  {
    permissions: ACCESS.PRACTICE,
    find: async (_, encoded) => {
      const page = await read<{ items: ConceptSummary[] }>(`/api/concepts?q=${encoded}&limit=${PER_SOURCE}`);
      return (page?.items ?? []).map((c) => entry(c.label, ROUTES.learningConcept(c.subject, c.concept), "Notebook"));
    },
  },
  {
    permissions: ACCESS.PRACTICE,
    find: async (_, encoded) => {
      const page = await read<LearningDaysPage>(`/api/knowledge/days?q=${encoded}`);
      return (page?.days ?? [])
        .flatMap((day) => day.items.map((item) => ({ date: day.date, item })))
        .slice(0, PER_SOURCE)
        .map(({ date, item }) =>
          entry(
            item.title,
            item.subject && item.concept
              ? ROUTES.learningConcept(item.subject, item.concept)
              : `${ROUTES.LEARNING_SUBJECTS}?view=days&q=${encodeURIComponent(item.title)}`,
            `Your ${item.type} · ${date}`,
          ),
        );
    },
  },
  {
    permissions: [PERMISSIONS.ASSESSMENTS.MANAGE_QUESTIONS],
    find: async (_, encoded) => {
      const page = await read<{ questions: Question[] }>(`/api/questions?search=${encoded}&limit=${PER_SOURCE}`);
      return (page?.questions ?? []).map((x) =>
        entry(x.title, `${ROUTES.QUESTION_BANK}?search=${encodeURIComponent(x.title)}`, "Question bank"),
      );
    },
  },
  {
    permissions: ACCESS.LABS,
    find: async (q) =>
      ((await read<LabCatalogEntry[]>("/api/labs/catalog")) ?? [])
        .filter((l) => contains(q, displayTitle(l.title)))
        .slice(0, PER_SOURCE)
        .map((l) => entry(displayTitle(l.title), ROUTES.lab(l.lab_id), "Lab")),
  },
  {
    permissions: [PERMISSIONS.COURSES.EDIT],
    find: async (_, encoded) => {
      const page = await read<LibraryItemPage>(`/api/library?q=${encoded}&limit=${PER_SOURCE}`);
      return (page?.items ?? []).map((i) =>
        entry(i.title, `${ROUTES.LIBRARY}?q=${encodeURIComponent(i.title)}`, `Library · ${i.kind}`),
      );
    },
  },
  {
    permissions: [PERMISSIONS.CONTENT.INTERVIEW_EXP],
    find: async (_, encoded) =>
      ((await read<Post[]>(`/api/interview-exp/posts?q=${encoded}&limit=${PER_SOURCE}`)) ?? []).map((p) =>
        entry(p.title, ROUTES.interviewExpPost(p.id), `Interview · ${p.company}`),
      ),
  },
  {
    permissions: [PERMISSIONS.CONTENT.CAPTURES],
    find: async (q) =>
      ((await read<Capture[]>("/api/captures")) ?? [])
        .filter((c) => contains(q, c.title, c.content, c.source_url))
        .slice(0, PER_SOURCE)
        .map((c) => {
          const title = c.title ?? c.source_url ?? c.type;
          return entry(title, `${ROUTES.CAPTURES}?q=${encodeURIComponent(title)}`, "Capture");
        }),
  },
];

export async function searchFinderContentAction(query: string): Promise<FinderEntry[]> {
  const q = query.trim().slice(0, LIST_SEARCH_MAX);
  if (q.length < 2) return [];
  const held = new Set(await getMyPermissions());
  const found = await Promise.all(
    SOURCES.filter((s) => s.permissions.some((p) => held.has(p))).map((s) => s.find(q, encodeURIComponent(q)).catch(() => [])),
  );
  const entries = found.flat();
  return entries.filter((e, i) => entries.findIndex((o) => o.href === e.href) === i);
}
