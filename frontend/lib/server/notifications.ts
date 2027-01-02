import "server-only";

import { cookies } from "next/headers";

import type { UnreadCountView } from "@/lib/notifications/types";
import { apiAction } from "@/lib/server/api";

export async function getUnreadCount(): Promise<number> {
  if (!(await cookies()).get("access_token")?.value) return 0;
  const res = await apiAction<UnreadCountView>("GET", "/api/notifications/unread-count");
  return res.data?.unread_count ?? 0;
}
