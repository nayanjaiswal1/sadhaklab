import { redirect } from "next/navigation";

import ROUTES from "@/lib/routes";

export default function OverviewPage() {
  redirect(`${ROUTES.LEARNING_SUBJECTS}?open=overview`);
}
