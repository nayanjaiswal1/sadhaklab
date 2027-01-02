"use client";

import { ActionButton } from "@/components/cohort/action-button";
import { deleteCourseAction } from "@/lib/courses/actions";
import ROUTES from "@/lib/routes";

interface CourseDeleteButtonProps {
  courseId: string;
  title: string;
}

export function CourseDeleteButton({ courseId, title }: CourseDeleteButtonProps) {
  return (
    <ActionButton
      className="text-destructive hover:text-destructive"
      confirm={{
        title: `Delete ${title}?`,
        description:
          "This removes the course, its lessons, its assignments and your own progress for good. It is refused if the course has purchases, certificates, or other people's progress, reviews or discussions.",
        label: "Delete course",
      }}
      run={() => deleteCourseAction(courseId)}
      success="Course deleted."
      successHref={`${ROUTES.COURSES}?status=archived`}
      variant="ghost"
    >
      Delete course
    </ActionButton>
  );
}
