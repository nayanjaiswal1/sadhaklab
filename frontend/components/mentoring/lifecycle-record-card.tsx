"use client";

import { useI18n } from "@/lib/i18n/context";
import { StatusBadge } from "@/components/shared/status-badge";
import type { ReactNode } from "react";

interface LifecycleRecordCardProps {
  status: string;
  timestamp: string;
  children: ReactNode;
}

export function LifecycleRecordCard({ status, timestamp, children }: LifecycleRecordCardProps) {
  const { formatDateTime } = useI18n();
  return (
    <div className="card-base flex flex-col gap-3 p-4">
      <div className="flex-between gap-4">
        <StatusBadge status={status} />
        <span className="text-xs text-muted-foreground">{formatDateTime(timestamp)}</span>
      </div>
      {children}
    </div>
  );
}
