import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { AppState, BinaryFiles } from "@excalidraw/excalidraw/types";

export interface DesignScene {
  elements: readonly ExcalidrawElement[];
  appState: Partial<AppState>;
  files?: BinaryFiles;
}

export interface DesignAttemptSummary {
  id: string;
  attempt_number: number;
  has_feedback: boolean;
  created_at: string;
  updated_at: string;
}

export interface DesignAttempt {
  id: string;
  module_id: string;
  user_id: string;
  attempt_number: number;
  scene: DesignScene;
  feedback?: string;
  feedback_at?: string;
  created_at: string;
  updated_at: string;
}

export interface DesignChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export const DESIGN_DRAW_PROMPT_MAX = 500;

export type DesignNodeKind = "client" | "service" | "gateway" | "database" | "cache" | "queue" | "external";

export interface DesignDiagramNode {
  id: string;
  label: string;
  detail: string;
  kind: DesignNodeKind;
  failure: boolean;
}

export interface DesignDiagramEdge {
  from: string;
  to: string;
  label: string;
  failure: boolean;
}

export interface DesignDiagram {
  title: string;
  nodes: DesignDiagramNode[];
  edges: DesignDiagramEdge[];
  notes: string[];
}

export interface DesignQuestionBoards {
  module_id: string;
  question: string;
  course_slug: string;
  course_title: string;
  updated_at: string;
  boards: { id: string; attempt_number: number; shape_count: number; has_feedback: boolean; updated_at: string }[];
}
