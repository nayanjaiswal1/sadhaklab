"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MoreVertical } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { ConfirmDialog } from "@nayanjaiswal1/kit/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@nayanjaiswal1/kit/ui/dropdown-menu";
import { deleteCourseAction } from "@/lib/courses/actions";
import ROUTES from "@/lib/routes";
import { useActionTransition } from "@/lib/use-action-transition";

interface ManageCourseMenuProps {
  courseSlug: string;
  courseTitle: string;
  published?: boolean;
  canEdit?: boolean;
  canViewAnalytics?: boolean;
  deletableId?: string;
}

export function ManageCourseMenu({
  courseSlug,
  courseTitle,
  published = false,
  canEdit = false,
  canViewAnalytics = false,
  deletableId,
}: ManageCourseMenuProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, startTransition] = useActionTransition();
  const hasLinks = canEdit || canViewAnalytics || published;
  if (!hasLinks && !deletableId) return null;

  function deleteCourse(id: string) {
    startTransition(async () => {
      const result = await deleteCourseAction(id);
      setConfirming(false);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Course deleted.");
      router.push(`${ROUTES.COURSES}?status=archived`);
      router.refresh();
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            aria-label={`${courseTitle} options`}
            className="touch-target"
            size="icon"
            variant="ghost"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreVertical aria-hidden className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
          {canEdit && (
            <DropdownMenuItem asChild>
              <Link href={ROUTES.courseEditSettings(courseSlug)}>Edit</Link>
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem asChild>
              <Link href={ROUTES.courseEditRevision(courseSlug)}>Revision content</Link>
            </DropdownMenuItem>
          )}
          {published && (
            <DropdownMenuItem asChild>
              <Link href={ROUTES.course(courseSlug)} rel="noopener noreferrer" target="_blank">
                Preview as student
              </Link>
            </DropdownMenuItem>
          )}
          {canViewAnalytics && (
            <DropdownMenuItem asChild>
              <Link href={ROUTES.courseEditAnalytics(courseSlug)}>Analytics</Link>
            </DropdownMenuItem>
          )}
          {deletableId && hasLinks && <DropdownMenuSeparator />}
          {deletableId && (
            <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setConfirming(true)}>
              Delete course
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {deletableId && (
        <ConfirmDialog
          destructive
          confirmLabel="Delete course"
          description="This removes the course, its lessons, its assignments and your own progress for good. It is refused if the course has purchases, certificates, or other people's progress, reviews or discussions."
          open={confirming}
          pending={deleting}
          title={`Delete ${courseTitle}?`}
          onConfirm={() => deleteCourse(deletableId)}
          onOpenChange={setConfirming}
        />
      )}
    </>
  );
}
