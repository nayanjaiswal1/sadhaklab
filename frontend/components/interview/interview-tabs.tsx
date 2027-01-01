import { RouteTabs } from "@/components/layout/route-tabs";
import ROUTES from "@/lib/routes";

const TABS: Record<"practice" | "experiences", { label: string; href: string }[]> = {
  practice: [
    { label: "Practice", href: ROUTES.INTERVIEW_PREP },
    { label: "Progress", href: ROUTES.INTERVIEW_PROGRESS },
    { label: "Skills", href: ROUTES.INTERVIEW_SKILLS },
  ],
  experiences: [{ label: "Experiences", href: ROUTES.INTERVIEW_EXP }],
};

interface InterviewTabsProps {
  allowed: ReadonlyArray<keyof typeof TABS>;
}

export function InterviewTabs({ allowed }: InterviewTabsProps) {
  const tabs = allowed.flatMap((key) => TABS[key]);
  if (tabs.length < 2) return null;
  return <RouteTabs tabs={tabs} />;
}
