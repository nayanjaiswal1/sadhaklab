"use client";

import { useI18n } from "@/lib/i18n/context";
import { inputToIso, isoToInput } from "@/lib/i18n/zoned";
import { Pencil } from "lucide-react";
import { parseAsBoolean, useQueryState } from "nuqs";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Textarea } from "@nayanjaiswal1/kit/ui/textarea";
import { Checkbox } from "@nayanjaiswal1/kit/ui/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@nayanjaiswal1/kit/ui/form";
import { FormInputField } from "@nayanjaiswal1/kit/ui/form-input-field";
import { FormSelectField } from "@nayanjaiswal1/kit/ui/form-select-field";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@nayanjaiswal1/kit/ui/dialog";
import { updateProjectAction } from "@/lib/workspace/project-actions";
import { PROJECT_VISIBILITY_OPTIONS } from "@/lib/constants";
import type { ProjectAssignment } from "@/lib/workspace/project-types";
import { DateInput } from "@/components/shared/date-input";

const Schema = z
  .object({
    title: z.string().min(2, "Title is too short."),
    description: z.string().optional(),
    visibility: z.enum(["private", "internal"]),
    required_approvals: z.string().refine((v) => v !== "" && Number(v) >= 0, "Enter a number."),
    protect_default_branch: z.boolean(),
    default_branch: z.string().min(1, "Default branch is required."),
    starts_at: z.string().optional(),
    due_at: z.string().optional(),
  })
  .refine((v) => !v.starts_at || !v.due_at || v.due_at > v.starts_at, {
    message: "Due date must be after the start date.",
    path: ["due_at"],
  });
type FormData = z.infer<typeof Schema>;

interface EditAssignmentPanelProps {
  assignment: ProjectAssignment;
}

export function EditAssignmentPanel({ assignment }: EditAssignmentPanelProps) {
  const { timeZone } = useI18n();
  const [open, setOpen] = useQueryState("edit-assignment", parseAsBoolean.withDefault(false));
  const form = useForm<FormData>({
    resolver: zodResolver(Schema),
    defaultValues: {
      title: assignment.title,
      description: assignment.description ?? "",
      visibility: assignment.visibility,
      required_approvals: String(assignment.required_approvals),
      protect_default_branch: assignment.protect_default_branch,
      default_branch: assignment.default_branch,
      starts_at: (assignment.starts_at ? isoToInput(assignment.starts_at, timeZone) : ""),
      due_at: (assignment.due_at ? isoToInput(assignment.due_at, timeZone) : ""),
    },
  });

  const onSubmit = async (data: FormData) => {
    const result = await updateProjectAction(assignment.id, {
      title: data.title,
      description: data.description?.trim() ? data.description.trim() : null,
      visibility: data.visibility,
      required_approvals: Number(data.required_approvals),
      protect_default_branch: data.protect_default_branch,
      default_branch: data.default_branch,
      starts_at: (data.starts_at ? inputToIso(data.starts_at, timeZone) : null),
      due_at: (data.due_at ? inputToIso(data.due_at, timeZone) : null),
    });
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success("Assignment updated.");
    void setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Pencil aria-hidden className="me-1.5 h-4 w-4" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="modal-responsive max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit assignment</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form className="form-stack" onSubmit={form.handleSubmit(onSubmit)}>
            <FormInputField control={form.control} label="Title" name="title" />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Optional…" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormSelectField control={form.control} label="Visibility" name="visibility" options={PROJECT_VISIBILITY_OPTIONS} />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormInputField control={form.control} label="Required approvals" name="required_approvals" type="number" />
              <FormInputField control={form.control} label="Default branch" name="default_branch" />
            </div>
            <FormField
              control={form.control}
              name="protect_default_branch"
              render={({ field }) => (
                <FormItem className="flex items-center gap-3 space-y-0">
                  <FormControl>
                    <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                  </FormControl>
                  <FormLabel className="font-normal">Protect the default branch</FormLabel>
                </FormItem>
              )}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                control={form.control}
                name="starts_at"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Starts</FormLabel>
                    <FormControl>
                      <DateInput type="datetime-local" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="due_at"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Due</FormLabel>
                    <FormControl>
                      <DateInput type="datetime-local" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <Button disabled={form.formState.isSubmitting} type="submit">
              {form.formState.isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
