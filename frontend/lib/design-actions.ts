"use server";

import { apiAction, type ActionResult } from "@/lib/server/api";
import type { DesignAttempt, DesignAttemptSummary, DesignChatMessage, DesignDiagram, DesignScene } from "@/lib/design";

export async function createDesignAttemptAction(moduleId: string): Promise<ActionResult<DesignAttempt>> {
  return apiAction<DesignAttempt>("POST", `/api/modules/${moduleId}/design/attempts`);
}

export async function startDesignAction(
  moduleId: string,
): Promise<ActionResult<{ attempts: DesignAttemptSummary[]; selected: DesignAttempt }>> {
  const existing = await apiAction<DesignAttemptSummary[]>("GET", `/api/modules/${moduleId}/design/attempts`);
  if (existing.error || !existing.data) return { error: existing.error ?? "Failed to open the whiteboard." };
  const latest = existing.data.at(-1);
  const opened = latest ? await getDesignAttemptAction(moduleId, latest.id) : await createDesignAttemptAction(moduleId);
  if (opened.error || !opened.data) return { error: opened.error ?? "Failed to open the whiteboard." };
  const selected = opened.data;
  return { data: { attempts: latest ? existing.data : [{ ...selected, has_feedback: false }], selected } };
}

export async function getDesignAttemptAction(
  moduleId: string,
  attemptId: string,
): Promise<ActionResult<DesignAttempt>> {
  return apiAction<DesignAttempt>("GET", `/api/modules/${moduleId}/design/attempts/${attemptId}`);
}

export async function saveDesignSceneAction(
  moduleId: string,
  attemptId: string,
  scene: DesignScene,
): Promise<ActionResult<DesignAttempt>> {
  return apiAction<DesignAttempt>("PUT", `/api/modules/${moduleId}/design/attempts/${attemptId}/scene`, { scene });
}

export async function drawDesignAction(
  moduleId: string,
  attemptId: string,
  prompt: string,
): Promise<ActionResult<DesignDiagram>> {
  return apiAction<DesignDiagram>("POST", `/api/modules/${moduleId}/design/attempts/${attemptId}/draw`, { prompt });
}

export async function getDesignFeedbackAction(
  moduleId: string,
  attemptId: string,
): Promise<ActionResult<{ feedback: string; feedback_at: string }>> {
  return apiAction("POST", `/api/modules/${moduleId}/design/attempts/${attemptId}/feedback`);
}

export async function sendDesignChatMessageAction(
  moduleId: string,
  content: string,
): Promise<ActionResult<DesignChatMessage[]>> {
  return apiAction<DesignChatMessage[]>("POST", `/api/modules/${moduleId}/design/chat`, { content });
}
