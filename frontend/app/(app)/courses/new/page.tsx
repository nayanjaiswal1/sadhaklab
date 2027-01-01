import { CourseWizard } from "@/components/courses/course-wizard";
import { Breadcrumb } from "@/components/shared/breadcrumb";
import ROUTES from "@/lib/routes";
import { PERMISSIONS } from "@/lib/auth/permission-codes";
import { requireAnyPermission } from "@/lib/server/permissions";
import { PageHeader } from "@nayanjaiswal1/kit/ui/page-header";

export const metadata = { title: "New course" };

export default async function NewCoursePage() {
  await requireAnyPermission([PERMISSIONS.COURSES.CREATE]);
  return (
    <div className="page-container">
      <Breadcrumb items={[{ label: "Teach", href: ROUTES.TEACH }, { label: "New" }]} />

      <PageHeader description="Set up the outline, add lessons, then publish when it is ready." title="New course" />
      <CourseWizard />
    </div>
  );
}
