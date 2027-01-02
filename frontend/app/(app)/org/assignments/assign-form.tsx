"use client";

import { useI18n } from "@/lib/i18n/context";
import { useActionState, useId, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { createAssignmentAction } from "@/app/actions/assignment-actions";
import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Checkbox } from "@nayanjaiswal1/kit/ui/checkbox";
import { Input } from "@nayanjaiswal1/kit/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@nayanjaiswal1/kit/ui/select";
import { todayIn } from "@/lib/i18n/zoned";
import { dueFromDateInput, type AssignmentOption, type AssignmentOptions } from "@/lib/orgs/assignments";
import ROUTES from "@/lib/routes";
import type { ActionResult } from "@/lib/server/api";
import { DateInput } from "@/components/shared/date-input";

const MAX_ASSIGNEES = 100;
const CONTENT_TYPES = [
  { value: "course", label: "Course" },
  { value: "path", label: "Path" },
] as const;
const ASSIGNEE_TYPES = [
  { value: "group", label: "Groups" },
  { value: "user", label: "People" },
] as const;

export function AssignForm({ options }: { options: AssignmentOptions }) {
  const { timeZone } = useI18n();
  const id = useId();
  const [contentType, setContentType] = useState<"course" | "path">("course");
  const [assigneeType, setAssigneeType] = useState<"group" | "user">("group");
  const [contentId, setContentId] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [due, setDue] = useState("");

  const contents: AssignmentOption[] = contentType === "course" ? options.courses : options.paths;
  const assignees: AssignmentOption[] = assigneeType === "group" ? options.groups : options.members;
  const toggle = (assignee: string) =>
    setPicked((p) => (p.includes(assignee) ? p.filter((x) => x !== assignee) : p.length < MAX_ASSIGNEES ? [...p, assignee] : p));
  const missing = [!contentId && `a ${contentType}`, picked.length === 0 && (assigneeType === "group" ? "a group" : "a person")].filter(Boolean);

  const [state, submit, pending] = useActionState<ActionResult<{ ids: string[] }>, FormData>(async (_prev, form) => {
    const result = await createAssignmentAction({
      content_type: contentType,
      content_id: contentId,
      assignee_type: assigneeType,
      assignee_ids: picked,
      due_at: dueFromDateInput(due, timeZone),
      remind_days_before: Number(form.get("remind") ?? 3),
    });
    if (result.ok) {
      toast.success("Assigned. Recipients are enrolled.");
      setPicked([]);
    }
    return result;
  }, {});

  return (
    <form action={submit} className="card-base flex max-w-3xl flex-col gap-6" onReset={(e) => e.preventDefault()}>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">What to assign</legend>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <TypeSwitch
            label="Content type"
            onPick={(v) => {
              setContentType(v);
              setContentId("");
            }}
            options={CONTENT_TYPES}
            value={contentType}
          />
          <div className="min-w-0 flex-1">
            <Select onValueChange={setContentId} value={contentId}>
              <SelectTrigger aria-label={contentType === "course" ? "Course" : "Path"}><SelectValue placeholder={`Choose a ${contentType}`} /></SelectTrigger>
              <SelectContent>
                {contents.map((o) => <SelectItem key={o.id} value={o.id}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </fieldset>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Who gets it</legend>
        <div className="flex flex-wrap items-center gap-3">
          <TypeSwitch
            label="Assign to"
            onPick={(v) => {
              setAssigneeType(v);
              setPicked([]);
            }}
            options={ASSIGNEE_TYPES}
            value={assigneeType}
          />
          <span aria-live="polite" className="text-sm text-muted-foreground">{picked.length} of up to {MAX_ASSIGNEES} chosen</span>
        </div>
        <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-md border border-border">
          {assignees.length === 0 && <li className="p-3 text-sm text-muted-foreground">{assigneeType === "group" ? <>No groups yet. <Link className="text-primary underline" href={ROUTES.GROUPS}>Create one</Link> first.</> : "No members yet."}</li>}
          {assignees.map((o) => (
            <li key={o.id}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 text-sm hover:bg-muted" htmlFor={`${id}-${o.id}`}>
                <Checkbox checked={picked.includes(o.id)} id={`${id}-${o.id}`} onCheckedChange={() => toggle(o.id)} />
                <span className="truncate">{o.label}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <label className="text-sm font-medium" htmlFor={`${id}-due`}>Due date (optional)</label>
          <DateInput id={`${id}-due`} min={todayIn(timeZone)} onChange={(e) => setDue(e.target.value)} placeholder="No due date" value={due} />
        </div>
        {due && (
          <div className="flex min-w-0 flex-col gap-2">
            <label className="text-sm font-medium" htmlFor={`${id}-remind`}>Send a reminder this many days before</label>
            <Input defaultValue={3} id={`${id}-remind`} max={30} min={0} name="remind" type="number" />
          </div>
        )}
      </div>

      {state.error && <p className="text-sm text-destructive" role="alert">{state.error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button disabled={pending || missing.length > 0} type="submit">
          {pending ? "Assigning…" : "Assign"}
        </Button>
        {missing.length > 0 && <p className="text-sm text-muted-foreground">Choose {missing.join(" and ")} first.</p>}
      </div>
    </form>
  );
}

interface TypeSwitchProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onPick: (value: T) => void;
}

function TypeSwitch<T extends string>({ label, options, value, onPick }: TypeSwitchProps<T>) {
  return (
    <fieldset aria-label={label} className="segment-track w-fit">
      {options.map((o) => (
        <Button aria-pressed={o.value === value} className="segment-item" key={o.value} onClick={() => onPick(o.value)} type="button" variant="unstyled">
          {o.label}
        </Button>
      ))}
    </fieldset>
  );
}
