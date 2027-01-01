"use server";

import { revalidatePath } from "next/cache";

import ROUTES from "@/lib/routes";
import { apiAction, type ActionResult } from "@/lib/server/api";

export async function setPlatformStaffRoleAction(userId: string, role: "platform_admin" | "user"): Promise<ActionResult> {
  const result = await apiAction("PUT", `/api/admin/platform/staff/${encodeURIComponent(userId)}`, { role });
  if (result.ok) revalidatePath(ROUTES.PLATFORM_USERS);
  return result;
}
