import "server-only";
import { apiGet } from "@/lib/server/api";
import type { DesignAttempt, DesignAttemptSummary, DesignChatMessage, DesignQuestionBoards } from "@/lib/design";

const BOARD_QUESTIONS_PER_PAGE = 20;

export async function getMyBoards(cursor?: string): Promise<{ items: DesignQuestionBoards[]; next_cursor?: string }> {
  const query = new URLSearchParams({ limit: String(BOARD_QUESTIONS_PER_PAGE), ...(cursor && { cursor }) });
  return apiGet(`/api/design/boards?${query}`);
}

export async function getModuleDesign(
  moduleId: string,
  attemptId?: string,
): Promise<{ attempts: DesignAttemptSummary[]; selected: DesignAttempt | null; chat: DesignChatMessage[] } | null> {
  let attempts: DesignAttemptSummary[];
  let chat: DesignChatMessage[];
  try {
    [attempts, chat] = await Promise.all([
      apiGet<DesignAttemptSummary[]>(`/api/modules/${moduleId}/design/attempts`),
      apiGet<DesignChatMessage[]>(`/api/modules/${moduleId}/design/chat`),
    ]);
  } catch {
    return null;
  }

  const targetId = attemptId && attempts.some((a) => a.id === attemptId)
    ? attemptId
    : attempts[attempts.length - 1]?.id;

  const selected = targetId
    ? await apiGet<DesignAttempt>(`/api/modules/${moduleId}/design/attempts/${targetId}`).catch(() => null)
    : null;

  return { attempts, selected, chat };
}
