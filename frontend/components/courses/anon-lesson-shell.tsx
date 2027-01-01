"use client";

import type { ReactNode } from "react";
import { LessonShell } from "@/components/courses/lesson-shell";
import { useAnonProgress } from "@/components/courses/use-anon-progress";
import type { CourseTree } from "@/lib/server/courses";

export function AnonLessonShell({ course, children }: { course: CourseTree; children: ReactNode }) {
  const { progress } = useAnonProgress(course.id);
  return (
    <LessonShell anonymous course={course} isEnrolled={false} progress={progress}>
      {children}
    </LessonShell>
  );
}
