import { redirect } from "next/navigation";

import ROUTES from "@/lib/routes";

export default async function JournalPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const next = new URLSearchParams({ view: "timeline" });
  for (const [k, v] of Object.entries(await searchParams)) if (v && k !== "view") next.set(k, v);
  redirect(`${ROUTES.LEARNING_SUBJECTS}?${next}`);
}
