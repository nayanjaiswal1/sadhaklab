"use client";

import { useI18n } from "@/lib/i18n/context";
import { Skeleton } from "@nayanjaiswal1/kit/ui/skeleton";

export default function PlatformLabsLoading() {
  const { t } = useI18n();
  return (
    <div className="page-container">
      <h1 className="page-title">{t("Platform labs")}</h1>
      <Skeleton className="mt-6 h-11 w-48" />
    </div>
  );
}
