import { RouteTabs } from "@/components/layout/route-tabs";
import ROUTES from "@/lib/routes";

const TABS = [
  { label: "All", href: ROUTES.PLATFORM_HIGHLIGHTS, exact: true },
  { label: "By source", href: ROUTES.PLATFORM_HIGHLIGHTS_BY_SOURCE },
  { label: "By model", href: ROUTES.PLATFORM_HIGHLIGHTS_BY_MODEL },
];

export function HighlightsTabs() {
  return <RouteTabs tabs={TABS} />;
}
