"use server";

import { revalidatePath } from "next/cache";

import type { AiModelInput, AiProbe, AiProviderInput, AiScope, AiTaskAssignment } from "@/lib/ai-settings/types";
import ROUTES from "@/lib/routes";
import { apiAction, type ActionResult } from "@/lib/server/api";

const SCOPES: Record<AiScope, { api: string; page: string }> = {
  site: { api: "/api/admin/platform/ai-models", page: ROUTES.PLATFORM_AI_USAGE_SETTINGS },
  org: { api: "/api/org/ai-models", page: ROUTES.ORG_SETTINGS_AI },
  user: { api: "/api/user/ai-models", page: ROUTES.SETTINGS_AI },
};

async function change<T = undefined>(scope: AiScope, method: "POST" | "PUT" | "DELETE", path: string, payload?: unknown): Promise<ActionResult<T>> {
  const { api, page } = SCOPES[scope];
  const result = await apiAction<T>(method, `${api}${path}`, payload);
  if (!result.error) revalidatePath(page);
  return result;
}

export async function addAiProviderAction(scope: AiScope, input: AiProviderInput): Promise<ActionResult<AiProbe>> {
  return change<AiProbe>(scope, "POST", "/providers", input);
}

export async function replaceAiKeyAction(scope: AiScope, providerId: string, apiKey: string): Promise<ActionResult<AiProbe>> {
  return change<AiProbe>(scope, "PUT", `/providers/${encodeURIComponent(providerId)}/key`, { api_key: apiKey });
}

export async function removeAiProviderAction(scope: AiScope, providerId: string): Promise<ActionResult> {
  return change(scope, "DELETE", `/providers/${encodeURIComponent(providerId)}`);
}

export async function addAiModelAction(scope: AiScope, providerId: string, input: AiModelInput): Promise<ActionResult<AiProbe>> {
  return change<AiProbe>(scope, "POST", `/providers/${encodeURIComponent(providerId)}/models`, input);
}

export async function setAiPricesAction(scope: AiScope, modelId: string, input: AiModelInput): Promise<ActionResult<AiProbe>> {
  return change<AiProbe>(scope, "PUT", `/models/${encodeURIComponent(modelId)}`, input);
}

export async function removeAiModelAction(scope: AiScope, modelId: string): Promise<ActionResult> {
  return change(scope, "DELETE", `/models/${encodeURIComponent(modelId)}`);
}

export async function testAiModelAction(scope: AiScope, modelId: string): Promise<ActionResult<AiProbe>> {
  return apiAction<AiProbe>("POST", `${SCOPES[scope].api}/models/${encodeURIComponent(modelId)}/test`);
}

export async function saveAiTasksAction(scope: AiScope, tasks: AiTaskAssignment[]): Promise<ActionResult> {
  return change(scope, "PUT", "/tasks", { tasks });
}
