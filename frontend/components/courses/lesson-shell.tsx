"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import { CourseSidebarDrawer } from "@/components/courses/course-sidebar-drawer";
import { CourseSidebarRail } from "@/components/courses/course-sidebar-rail";
import type { CourseTree, ModuleProgress } from "@/lib/server/courses";
import ROUTES from "@/lib/routes";

const SetLabOpenContext = createContext<(open: boolean) => void>(() => {});

export function CollapseSidebarForLab() {
  const setLabOpen = useContext(SetLabOpenContext);
  useLayoutEffect(() => {
    setLabOpen(true);
    return () => setLabOpen(false);
  }, [setLabOpen]);
  return null;
}

interface LessonShellProps {
  course: CourseTree;
  isEnrolled: boolean;
  progress: ModuleProgress[];
  anonymous?: boolean;
  children: ReactNode;
}

export function LessonShell({ course, isEnrolled, progress, anonymous = false, children }: LessonShellProps) {
  const { moduleId = "" } = useParams<{ moduleId?: string }>();
  const [labOpen, setLabOpen] = useState(false);
  const current = course.sections.flatMap((s) => s.modules).find((m) => m.id === moduleId);
  const isFullScreen = !anonymous && current?.type === "coding" && !current.locked;
  const sidebar = { anonymous, course, currentModuleId: moduleId, isEnrolled, progress };

  return (
    <SetLabOpenContext value={setLabOpen}>
      <div className={isFullScreen ? "contents" : "flex flex-col gap-6 lg:flex-row lg:items-start"}>
        {!isFullScreen && (
          <CourseSidebarRail
            key={labOpen ? "lab" : "nav"}
            {...sidebar}
            back={anonymous ? { href: ROUTES.course(course.slug), label: "Back to course overview" } : undefined}
            defaultCollapsed={labOpen}
          />
        )}
        <div className={isFullScreen ? "contents" : "min-w-0 flex-1"}>
          {!isFullScreen && <CourseSidebarDrawer {...sidebar} currentModuleTitle={current?.title ?? course.title} />}
          {children}
        </div>
      </div>
    </SetLabOpenContext>
  );
}
