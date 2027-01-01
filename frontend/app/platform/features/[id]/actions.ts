"use server";

import { revalidatePath } from "next/cache";
import { apiAction, type ActionResult } from "@/lib/server/api";
import ROUTES from "@/lib/routes";

export async function setOrgFeatureFlagAction(
  orgId: string,
  key: string,
  enabled: boolean,
): Promise<ActionResult> {
  const result = await apiAction("PATCH", `/api/admin/features/orgs/${orgId}/${key}`, { enabled });
  if (result.ok) revalidatePath(ROUTES.platformOrgFeatures(orgId));
  return result;
}

export async function clearOrgFeatureFlagAction(
  orgId: string,
  key: string,
): Promise<ActionResult> {
  const result = await apiAction("DELETE", `/api/admin/features/orgs/${orgId}/${key}`);
  if (result.ok) revalidatePath(ROUTES.platformOrgFeatures(orgId));
  return result;
}

export async function setOrgTierAction(orgId: string, tierId: string, reason?: string): Promise<ActionResult> {
  const result = await apiAction("PUT", `/api/admin/orgs/${orgId}/tier`, { tier_id: tierId, reason });
  if (result.ok) revalidatePath(ROUTES.platformOrgFeatures(orgId));
  return result;
}
