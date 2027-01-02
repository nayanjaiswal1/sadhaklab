"use client";

import { useI18n } from "@/lib/i18n/context";
import { inputToIso, isoToInput } from "@/lib/i18n/zoned";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@nayanjaiswal1/kit/ui/button";
import { Checkbox } from "@nayanjaiswal1/kit/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@nayanjaiswal1/kit/ui/dialog";
import { recordAttendanceAction } from "@/lib/workspace/phase3-actions";
import type { Meeting, Member } from "@/lib/workspace/types";
import { DateInput } from "@/components/shared/date-input";

interface AttendanceDialogProps {
  workspaceId: string;
  meeting: Meeting;
  members: Member[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function AttendanceDialog({ workspaceId, meeting, members, open, onOpenChange }: AttendanceDialogProps) {
  const { timeZone } = useI18n();
  const activeMembers = members.filter((m) => m.status === "active");
  const [occurrenceAt, setOccurrenceAt] = useState(() => isoToInput(meeting.starts_at, timeZone));
  const [attended, setAttended] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState(false);

  function toggle(userId: string) {
    setAttended((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  }

  async function submit() {
    if (!occurrenceAt) {
      toast.error("Pick the occurrence date/time.");
      return;
    }
    setPending(true);
    const result = await recordAttendanceAction(workspaceId, meeting.calendar_event_id, {
      occurrence_at: inputToIso(occurrenceAt, timeZone),
      attendance: activeMembers.map((m) => ({ user_id: m.user_id, attended: attended.has(m.user_id) })),
    });
    setPending(false);
    if (result.error) {
      toast.error(result.error);
      return;
    }
    toast.success("Attendance recorded.");
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="modal-responsive">
        <DialogHeader><DialogTitle>Record attendance: {meeting.title}</DialogTitle></DialogHeader>
        <div className="form-stack">
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="occurrence-at">Occurrence</label>
            <DateInput
              id="occurrence-at"
              type="datetime-local"
              value={occurrenceAt}
              onChange={(e) => setOccurrenceAt(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-medium">Attendees</span>
            <ul className="flex max-h-56 flex-col gap-1.5 overflow-y-auto rounded-md border border-border p-2">
              {activeMembers.map((m) => (
                <li className="flex items-center gap-2" key={m.user_id}>
                  <Checkbox checked={attended.has(m.user_id)} id={`attended-${m.user_id}`} onCheckedChange={() => toggle(m.user_id)} />
                  <label className="text-sm" htmlFor={`attended-${m.user_id}`}>{m.name}</label>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <DialogFooter>
          <Button disabled={pending} onClick={submit}>{pending ? "Saving…" : "Save attendance"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
