import { Suspense, type ReactNode } from "react";
import { CrumbName } from "@/components/shared/crumb-name";
import ROUTES from "@/lib/routes";
import { getCurrentUser } from "@/lib/server/auth";
import { getCourseDetailBySlug, OUTLINE_ONLY } from "@/lib/server/courses";

interface CourseLayoutProps {
  params: Promise<{ slug: string }>;
  children: ReactNode;
}

async function CourseCrumb({ slug }: { slug: string }) {
  if (!(await getCurrentUser())) return null;
  const course = await getCourseDetailBySlug(slug, OUTLINE_ONLY).catch(() => null);
  return course && <CrumbName href={ROUTES.course(slug)} name={course.title} />;
}

export default async function CourseLayout({ params, children }: CourseLayoutProps) {
  const { slug } = await params;
  return (
    <>
      <Suspense>
        <CourseCrumb slug={slug} />
      </Suspense>
      {children}
    </>
  );
}
