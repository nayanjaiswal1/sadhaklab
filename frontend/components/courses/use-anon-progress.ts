"use client";

import { useMemo, useSyncExternalStore } from "react";
import { anonSnapshot, parseAnonProgress, subscribeAnonProgress } from "@/lib/courses/anon-progress";
import type { ModuleProgress } from "@/lib/server/courses";

export function useAnonProgress(courseId: string) {
  const raw = useSyncExternalStore(subscribeAnonProgress, () => anonSnapshot(courseId), () => null);
  return useMemo(() => {
    const { completedModuleIds, notes } = parseAnonProgress(raw);
    const progress: ModuleProgress[] = completedModuleIds.map((moduleId) => ({
      module_id: moduleId,
      status: "completed",
      last_position_seconds: 0,
      completed_at: null,
      updated_at: "",
    }));
    return { completedIds: new Set(completedModuleIds), notes, progress };
  }, [raw]);
}
