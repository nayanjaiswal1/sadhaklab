import type { Translate } from "@/lib/i18n/translate";
import { inputToIso, isoToInput } from "@/lib/i18n/zoned";
export type AssignmentState = "not_started" | "in_progress" | "completed";

export interface Assignment {
  id: string;
  content_type: "course" | "path";
  content_id: string;
  content_title: string;
  assignee_type: "user" | "group";
  assignee_id: string;
  assignee_name: string;
  due_at: string | null;
  remind_days_before: number;
  assigned_at: string;
  recipients: number;
  completed: number;
  in_progress: number;
  not_started: number;
  overdue: number;
}

export interface AssignmentRecipient {
  user_id: string;
  name: string;
  email: string;
  state: AssignmentState;
  done: number;
  total: number;
  overdue: boolean;
}

export interface AssignmentOption {
  id: string;
  label: string;
}

export interface AssignmentOptions {
  groups: AssignmentOption[];
  members: AssignmentOption[];
  courses: AssignmentOption[];
  paths: AssignmentOption[];
}

export interface MyAssignment {
  assignment_id: string;
  content_type: "course" | "path";
  content_id: string;
  title: string;
  slug: string;
  due_at: string | null;
  state: AssignmentState;
  done: number;
  total: number;
  overdue: boolean;
}

export const STATE_LABEL: Record<AssignmentState, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
};

export function formatDue(due: string | null, { formatDate }: Pick<Translate, "formatDate">): string {
  return due ? formatDate(due) : "No due date";
}

export function dueFromDateInput(day: string, timeZone: string | undefined): string | null {
  return day ? inputToIso(`${day}T23:59`, timeZone) : null;
}

export function dateInputFromDue(due: string | null, timeZone: string | undefined): string {
  return due ? isoToInput(due, timeZone).slice(0, 10) : "";
}
