import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { AnonLessonShell } from "@/components/courses/anon-lesson-shell";
import { CourseProgressProvider } from "@/components/courses/course-progress-provider";
import { LessonShell } from "@/components/courses/lesson-shell";
import { nullIfMissing } from "@/lib/server/api";
import { getCourseDetailBySlug, getPublicCourseTree, OUTLINE_ONLY } from "@/lib/server/courses";

interface Props {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function LearnLayout({ children, params }: Props) {
  const { slug } = await params;
  if (!(await cookies()).get("access_token")?.value) {
    const tree = await getPublicCourseTree(slug, OUTLINE_ONLY);
    return tree ? <AnonLessonShell course={tree}>{children}</AnonLessonShell> : children;
  }

  const tree = await getCourseDetailBySlug(slug, OUTLINE_ONLY).catch(nullIfMissing);
  if (!tree) notFound();
  return (
    <CourseProgressProvider courseId={tree.id} slug={slug}>
      <LessonShell course={tree} isEnrolled={tree.is_enrolled} progress={tree.progress?.modules ?? []}>
        {children}
      </LessonShell>
    </CourseProgressProvider>
  );
}
