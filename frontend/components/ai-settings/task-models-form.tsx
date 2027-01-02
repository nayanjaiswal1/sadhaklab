"use client";

import { useI18n } from "@/lib/i18n/context";
import { useForm, type Control, type FieldPath } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Form } from "@nayanjaiswal1/kit/ui/form";
import { FormSelectField } from "@nayanjaiswal1/kit/ui/form-select-field";
import { AI_NO_MODEL, type AiScope, type AiTask, type AiTaskAssignment } from "@/lib/ai-settings/types";
import { formatCount, formatUsd } from "@/lib/platform-ai-usage";
import { saveAiTasksAction } from "@/lib/ai-settings/actions";

type TaskValues = Record<string, { main: string; backup: string }>;

interface TaskModelsFormProps {
  scope: AiScope;
  tasks: AiTask[];
  options: { value: string; label: string }[];
  unsetLabel: string;
  usageDays: number;
}

function toAssignments(values: TaskValues): AiTaskAssignment[] {
  return Object.entries(values)
    .filter(([, v]) => v.main !== AI_NO_MODEL)
    .map(([task, v]) => ({ task, model_id: v.main, backup_model_id: v.backup === AI_NO_MODEL ? null : v.backup }));
}

export function TaskModelsForm({ scope, tasks, options, unsetLabel, usageDays }: TaskModelsFormProps) {
  const { t, text } = useI18n();
  const form = useForm<TaskValues>({
    values: Object.fromEntries(tasks.map((t) => [t.key, { main: t.model_id ?? AI_NO_MODEL, backup: t.backup_model_id ?? AI_NO_MODEL }])),
  });
  const onSubmit = form.handleSubmit(async (values) => {
    for (const [task, v] of Object.entries(values)) {
      if (v.backup !== AI_NO_MODEL && (v.main === AI_NO_MODEL || v.main === v.backup)) {
        form.setError(`${task}.backup`, { message: v.main === v.backup ? t("Choose a different backup.") : t("Choose a main model first.") });
        return;
      }
    }
    const { error, fieldErrors } = await saveAiTasksAction(scope, toAssignments(values));
    for (const [task, message] of Object.entries(fieldErrors ?? {})) form.setError(`${task}.main`, { message });
    if (error && !fieldErrors) toast.error(text(error));
    if (!error && !fieldErrors) toast.success(t("Saved. New AI calls use these models within 30 seconds."));
  });

  return (
    <Form {...form}>
      <form noValidate className="card-base form-stack" onSubmit={onSubmit}>
        <ul className="divide-y divide-border">
          {tasks.map((t) => (
            <TaskRow control={form.control} key={t.key} options={options} unsetLabel={unsetLabel} task={t} usageDays={usageDays} />
          ))}
        </ul>
        <Button className="self-start" disabled={form.formState.isSubmitting || !form.formState.isDirty} type="submit">
          {form.formState.isSubmitting ? t("Saving…") : t("Save")}
        </Button>
      </form>
    </Form>
  );
}

interface TaskRowProps extends Omit<TaskModelsFormProps, "tasks" | "scope"> {
  control: Control<TaskValues>;
  task: AiTask;
}

function TaskRow({ control, task, options, unsetLabel, usageDays }: TaskRowProps) {
  const { t, text } = useI18n();
  const unset = task.key === "default" ? unsetLabel : "Same as Everything else";
  return (
    <li className="grid gap-4 py-4 first:pt-0 lg:grid-cols-3">
      <div className="min-w-0">
        <h3>{text(task.label)}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{text(task.hint)}</p>
        <p className="mt-1 text-sm tabular-nums">
          {task.failures > 0
            ? t("{cost} · {calls} calls · {failed} failed in {days} days", { cost: formatUsd(task.cost_micros), calls: formatCount(task.calls), failed: formatCount(task.failures), days: usageDays })
            : t("{cost} · {calls} calls in {days} days", { cost: formatUsd(task.cost_micros), calls: formatCount(task.calls), days: usageDays })}
        </p>
      </div>
      <FormSelectField control={control} label={t("Model")} name={`${task.key}.main` as FieldPath<TaskValues>} options={[{ value: AI_NO_MODEL, label: text(unset) }, ...options]} />
      <FormSelectField control={control} label={t("Backup model")} name={`${task.key}.backup` as FieldPath<TaskValues>} options={[{ value: AI_NO_MODEL, label: t("No backup") }, ...options]} />
    </li>
  );
}
