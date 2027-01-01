import { RouteTabs } from "@/components/layout/route-tabs";
import ROUTES from "@/lib/routes";

const TABS = [
  { label: "Learners", href: ROUTES.ORG_REPORTS, exact: true },
  { label: "Activity and revenue", href: ROUTES.ORG_REPORTS_ENGAGEMENT },
  { label: "Skills", href: ROUTES.ORG_REPORTS_SKILLS },
  { label: "Courses", href: ROUTES.ORG_REPORTS_PERFORMANCE },
];

export function ReportTabs() {
  return <RouteTabs tabs={TABS} />;
}
